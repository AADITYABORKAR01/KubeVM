package storage

import (
	"context"
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// AvailablePV is the response shape for a PersistentVolume that can be hotplugged.
type AvailablePV struct {
	Name         string   `json:"name"`
	Capacity     string   `json:"capacity"`
	AccessModes  []string `json:"accessModes"`
	StorageClass string   `json:"storageClass"`
}

type hotplugFromPVRequest struct {
	PVName string `json:"pvName" binding:"required"`
	Bus    string `json:"bus"` // virtio | scsi | sata; defaults to virtio
}

// StorageClassInfo is the response shape for a StorageClass.
type StorageClassInfo struct {
	Name        string `json:"name"`
	Provisioner string `json:"provisioner"`
	IsDefault   bool   `json:"isDefault"`
}

// ListStorageClasses godoc
// @Summary      List StorageClasses
// @Description  Returns all StorageClasses in the cluster
// @Tags         storage
// @Produce      json
// @Success      200  {array}  StorageClassInfo
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/k8s/storageclasses [get]
func (h *Handler) ListStorageClasses(c *gin.Context) {
	ctx := context.Background()
	scList, err := h.clients.Kubernetes.StorageV1().StorageClasses().List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	result := make([]StorageClassInfo, 0, len(scList.Items))
	for _, sc := range scList.Items {
		isDefault := sc.Annotations["storageclass.kubernetes.io/is-default-class"] == "true" ||
			sc.Annotations["storageclass.beta.kubernetes.io/is-default-class"] == "true"
		result = append(result, StorageClassInfo{
			Name:        sc.Name,
			Provisioner: sc.Provisioner,
			IsDefault:   isDefault,
		})
	}
	c.JSON(http.StatusOK, result)
}

// ListAvailablePVs godoc
// @Summary      List available PersistentVolumes
// @Description  Returns PersistentVolumes in Available phase that are not bound to any PVC
// @Tags         storage
// @Produce      json
// @Success      200  {array}  AvailablePV
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/k8s/pvs [get]
func (h *Handler) ListAvailablePVs(c *gin.Context) {
	ctx := context.Background()
	pvList, err := h.clients.Kubernetes.CoreV1().PersistentVolumes().List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	result := make([]AvailablePV, 0)
	for _, pv := range pvList.Items {
		if pv.Status.Phase != corev1.VolumeAvailable {
			continue
		}
		capacity := ""
		if q, ok := pv.Spec.Capacity[corev1.ResourceStorage]; ok {
			capacity = q.String()
		}
		modes := make([]string, 0, len(pv.Spec.AccessModes))
		for _, m := range pv.Spec.AccessModes {
			modes = append(modes, string(m))
		}
		result = append(result, AvailablePV{
			Name:         pv.Name,
			Capacity:     capacity,
			AccessModes:  modes,
			StorageClass: pv.Spec.StorageClassName,
		})
	}
	c.JSON(http.StatusOK, result)
}

// HotplugFromPV godoc
// @Summary      Hotplug a volume from an available PersistentVolume
// @Description  Creates a PVC bound to the given PV then live-attaches it to the running VM
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        vol  path string true "Volume name (used inside the VM)"
// @Param        body body hotplugFromPVRequest true "PV hotplug request"
// @Success      204
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes/{vol}/hotplug-from-pv [post]
func (h *Handler) HotplugFromPV(c *gin.Context) {
	var req hotplugFromPVRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	ns := h.clients.Namespace
	vmName := c.Param("name")
	volName := c.Param("vol")

	// Fetch the PV to verify it is Available and read its attributes.
	pv, err := h.clients.Kubernetes.CoreV1().PersistentVolumes().Get(ctx, req.PVName, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if pv.Status.Phase != corev1.VolumeAvailable {
		apierrors.BadRequest(c, fmt.Sprintf("PersistentVolume %q is not Available (phase: %s)", req.PVName, pv.Status.Phase))
		return
	}

	// Build a PVC name: "hp-<vmName>-<volName>", max 63 chars (K8s DNS label limit).
	pvcName := sanitizeName(fmt.Sprintf("hp-%s-%s", vmName, volName), 63)

	// Copy capacity from PV.
	pvCapacity := pv.Spec.Capacity[corev1.ResourceStorage]
	storageReq := resource.NewQuantity(pvCapacity.Value(), resource.BinarySI)

	pvc := &corev1.PersistentVolumeClaim{
		ObjectMeta: metav1.ObjectMeta{
			Name:      pvcName,
			Namespace: ns,
			Labels:    map[string]string{"kubevm.io/hotplug-vm": vmName},
		},
		Spec: corev1.PersistentVolumeClaimSpec{
			AccessModes: pv.Spec.AccessModes,
			VolumeName:  pv.Name, // bind to this specific PV
			Resources: corev1.ResourceRequirements{
				Requests: corev1.ResourceList{
					corev1.ResourceStorage: *storageReq,
				},
			},
		},
	}
	if pv.Spec.StorageClassName != "" {
		pvc.Spec.StorageClassName = &pv.Spec.StorageClassName
	}

	if _, err := h.clients.Kubernetes.CoreV1().PersistentVolumeClaims(ns).Create(ctx, pvc, metav1.CreateOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// Hotplug the newly created PVC to the running VMI.
	bus := kubevirtv1.DiskBus(req.Bus)
	if bus == "" {
		bus = "virtio"
	}

	opts := &kubevirtv1.AddVolumeOptions{
		Name: volName,
		Disk: &kubevirtv1.Disk{
			Name: volName,
			DiskDevice: kubevirtv1.DiskDevice{
				Disk: &kubevirtv1.DiskTarget{Bus: bus},
			},
		},
		VolumeSource: &kubevirtv1.HotplugVolumeSource{
			PersistentVolumeClaim: &kubevirtv1.PersistentVolumeClaimVolumeSource{
				PersistentVolumeClaimVolumeSource: corev1.PersistentVolumeClaimVolumeSource{
					ClaimName: pvcName,
				},
			},
		},
	}

	if err := h.clients.KubeVirt.VirtualMachineInstance(ns).AddVolume(ctx, vmName, opts); err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"pvcName": pvcName, "pvName": req.PVName, "volName": volName})
}

// sanitizeName trims and lowercases a name, replacing invalid chars with '-', up to maxLen.
func sanitizeName(s string, maxLen int) string {
	s = strings.ToLower(s)
	var b strings.Builder
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '-' {
			b.WriteRune(r)
		} else {
			b.WriteRune('-')
		}
	}
	result := strings.Trim(b.String(), "-")
	if len(result) > maxLen {
		result = result[:maxLen]
	}
	return result
}
