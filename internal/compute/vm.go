package compute

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sort"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/distros"
	"github.com/mayankgongal/industrial-project/internal/errors"
	gorqlite "github.com/rqlite/gorqlite"
	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// ListNamespaces godoc
// @Summary      List namespaces
// @Description  Returns all namespaces available in the cluster
// @Tags         compute
// @Produce      json
// @Success      200  {array}   string
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/namespaces [get]
func (h *Handler) ListNamespaces(c *gin.Context) {
	ctx := c.Request.Context()
	list, err := h.clients.Kubernetes.CoreV1().Namespaces().List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	namespaces := make([]string, 0, len(list.Items))
	for i := range list.Items {
		namespaces = append(namespaces, list.Items[i].Name)
	}
	sort.Strings(namespaces)

	c.JSON(http.StatusOK, namespaces)
}

// CreateVMRequest is the request body for creating a new VM.
type CreateVMRequest struct {
	Name        string            `json:"name" binding:"required"`
	Namespace   string            `json:"namespace"`
	Distro      string            `json:"distro" binding:"required"`
	Version     string            `json:"version"`
	CPUCores    uint32            `json:"cpuCores" binding:"required,min=1"`
	MemoryMB    int64             `json:"memoryMb" binding:"required,min=512"`
	DiskGB      int               `json:"diskGb" binding:"required,min=10"`
	SSHKeyID    string            `json:"sshKeyId"`
	Labels      map[string]string `json:"labels"`
	Annotations map[string]string `json:"annotations"`
}

// ListVMs godoc
// @Summary      List virtual machines
// @Description  Returns all VirtualMachine objects in the configured namespace
// @Tags         compute
// @Produce      json
// @Success      200  {array}   object
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/vms [get]
func (h *Handler) ListVMs(c *gin.Context) {
	ctx := c.Request.Context()
	opts := &metav1.ListOptions{}
	list, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).List(ctx, opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list.Items)
}

// GetVM godoc
// @Summary      Get a virtual machine
// @Description  Returns details of a specific VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  object
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/vms/{name} [get]
func (h *Handler) GetVM(c *gin.Context) {
	ctx := c.Request.Context()
	name := c.Param("name")
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, name, opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, vm)
}

// CreateVM godoc
// @Summary      Create a virtual machine
// @Description  Creates a new VirtualMachine from a distro catalog image
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        body body CreateVMRequest true "VM spec"
// @Success      201  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/vms [post]
func (h *Handler) CreateVM(c *gin.Context) {
	var req CreateVMRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ns := req.Namespace
	if ns == "" {
		ns = h.clients.Namespace
	}

	d, ok := distros.GetDistro(req.Distro)
	if !ok {
		apierrors.BadRequest(c, "unknown distro: "+req.Distro)
		return
	}

	version := distros.GetLatestVersion(d)
	if req.Version != "" {
		found := false
		for i := range d.Versions {
			if d.Versions[i].Tag == req.Version {
				version = &d.Versions[i]
				found = true
				break
			}
		}
		if !found {
			apierrors.BadRequest(c, "version '"+req.Version+"' not found for distro '"+req.Distro+"'")
			return
		}
	}
	if version == nil {
		apierrors.BadRequest(c, "version not found for distro: "+req.Distro)
		return
	}

	// Build cloud-init userdata
	userData := "#cloud-config\npackage_update: true\n"
	if req.SSHKeyID != "" {
		results, err := h.db.Query([]gorqlite.ParameterizedStatement{
			{Query: "SELECT public_key FROM ssh_keys WHERE id = ?", Arguments: []interface{}{req.SSHKeyID}},
		})
		if err == nil && len(results) > 0 && results[0].NumRows() > 0 {
			for results[0].Next() {
				var pubKey string
				_ = results[0].Scan(&pubKey)
				userData += fmt.Sprintf("ssh_authorized_keys:\n  - %s\n", pubKey)
			}
		}
	}

	running := false
	diskName := req.Name + "-disk"
	memReq := resource.NewQuantity(req.MemoryMB*1024*1024, resource.BinarySI)

	vm := &kubevirtv1.VirtualMachine{
		ObjectMeta: metav1.ObjectMeta{
			Name:        req.Name,
			Namespace:   ns,
			Labels:      req.Labels,
			Annotations: req.Annotations,
		},
		Spec: kubevirtv1.VirtualMachineSpec{
			Running: &running,
			Template: &kubevirtv1.VirtualMachineInstanceTemplateSpec{
				ObjectMeta: metav1.ObjectMeta{
					Labels: map[string]string{"kubevirt.io/vm": req.Name},
				},
				Spec: kubevirtv1.VirtualMachineInstanceSpec{
					Domain: kubevirtv1.DomainSpec{
						CPU: &kubevirtv1.CPU{Cores: req.CPUCores},
						Resources: kubevirtv1.ResourceRequirements{
							Requests: corev1.ResourceList{
								corev1.ResourceMemory: *memReq,
							},
						},
						Devices: kubevirtv1.Devices{
							Disks: []kubevirtv1.Disk{
								{Name: diskName, DiskDevice: kubevirtv1.DiskDevice{Disk: &kubevirtv1.DiskTarget{Bus: "virtio"}}},
								{Name: "cloudinit", DiskDevice: kubevirtv1.DiskDevice{Disk: &kubevirtv1.DiskTarget{Bus: "virtio"}}},
							},
							Interfaces: []kubevirtv1.Interface{
								{Name: "default", InterfaceBindingMethod: kubevirtv1.InterfaceBindingMethod{Masquerade: &kubevirtv1.InterfaceMasquerade{}}},
							},
						},
					},
					Networks: []kubevirtv1.Network{
						{Name: "default", NetworkSource: kubevirtv1.NetworkSource{Pod: &kubevirtv1.PodNetwork{}}},
					},
					Volumes: []kubevirtv1.Volume{
						{
							Name: diskName,
							VolumeSource: kubevirtv1.VolumeSource{
								ContainerDisk: &kubevirtv1.ContainerDiskSource{Image: version.ImageURL},
							},
						},
						{
							Name: "cloudinit",
							VolumeSource: kubevirtv1.VolumeSource{
								CloudInitNoCloud: &kubevirtv1.CloudInitNoCloudSource{UserData: userData},
							},
						},
					},
				},
			},
		},
	}

	ctx := c.Request.Context()
	// VirtualMachineInterface.Create does not accept CreateOptions
	created, err := h.clients.KubeVirt.VirtualMachine(ns).Create(ctx, vm)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// UpdateVM godoc
// @Summary      Update a virtual machine
// @Description  Applies a JSON merge patch to a VirtualMachine spec
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body object true "JSON merge patch"
// @Success      200  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/vms/{name} [put]
func (h *Handler) UpdateVM(c *gin.Context) {
	name := c.Param("name")
	var patch map[string]interface{}
	if err := c.ShouldBindJSON(&patch); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}
	ctx := c.Request.Context()
	opts := &metav1.PatchOptions{}
	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, name, types.MergePatchType, patchBytes, opts,
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// DeleteVM godoc
// @Summary      Delete a virtual machine
// @Description  Deletes a VirtualMachine and its associated resources
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/vms/{name} [delete]
func (h *Handler) DeleteVM(c *gin.Context) {
	name := c.Param("name")
	ctx := c.Request.Context()
	opts := &metav1.DeleteOptions{}
	err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Delete(ctx, name, opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
