package lifecycle

import (
	"context"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	k8serrors "k8s.io/apimachinery/pkg/api/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// StartupScriptRequest is the request/response body for cloud-init data.
type StartupScriptRequest struct {
	UserData    string `json:"userData"`
	NetworkData string `json:"networkData"`
}

// GetStartupScript godoc
// @Summary      Get the cloud-init startup script for a VM
// @Description  Reads userData and networkData from the VM's cloud-init Secret
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  StartupScriptRequest
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/startup [get]
func (h *Handler) GetStartupScript(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	secretName := name + "-cloud-init"

	secret, err := h.clients.Kubernetes.CoreV1().Secrets(ns).Get(ctx, secretName, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// Secret.Data is already decoded from base64 by the k8s client.
	resp := StartupScriptRequest{
		UserData:    string(secret.Data["userData"]),
		NetworkData: string(secret.Data["networkData"]),
	}
	c.JSON(http.StatusOK, resp)
}

// SetStartupScript godoc
// @Summary      Set the cloud-init startup script for a VM
// @Description  Creates or updates the VM's cloud-init Secret and patches the VM volume reference
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        name path string             true "VM name"
// @Param        body body  StartupScriptRequest true "Cloud-init data"
// @Success      204
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/startup [put]
func (h *Handler) SetStartupScript(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	secretName := name + "-cloud-init"

	var req StartupScriptRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	secretData := map[string][]byte{
		"userData":    []byte(req.UserData),
		"networkData": []byte(req.NetworkData),
	}

	// Try to get the existing Secret; create if not found.
	existing, err := h.clients.Kubernetes.CoreV1().Secrets(ns).Get(ctx, secretName, metav1.GetOptions{})
	if k8serrors.IsNotFound(err) {
		newSecret := &corev1.Secret{
			ObjectMeta: metav1.ObjectMeta{
				Name:      secretName,
				Namespace: ns,
			},
			Data: secretData,
		}
		if _, err := h.clients.Kubernetes.CoreV1().Secrets(ns).Create(ctx, newSecret, metav1.CreateOptions{}); err != nil {
			apierrors.K8sError(c, err)
			return
		}
	} else if err != nil {
		apierrors.K8sError(c, err)
		return
	} else {
		existing.Data = secretData
		if _, err := h.clients.Kubernetes.CoreV1().Secrets(ns).Update(ctx, existing, metav1.UpdateOptions{}); err != nil {
			apierrors.K8sError(c, err)
			return
		}
	}

	// Patch the VM to reference this Secret in its cloudInitNoCloud volume.
	vm, err := h.clients.KubeVirt.VirtualMachine(ns).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		apierrors.InternalError(c, fmt.Errorf("VM has no template spec"))
		return
	}

	updated := false
	for i := range vm.Spec.Template.Spec.Volumes {
		v := &vm.Spec.Template.Spec.Volumes[i]
		if v.CloudInitNoCloud != nil {
			v.CloudInitNoCloud = &kubevirtv1.CloudInitNoCloudSource{
				UserDataSecretRef: &corev1.LocalObjectReference{Name: secretName},
			}
			updated = true
			break
		}
	}
	if !updated {
		// No existing cloudInitNoCloud volume — add one.
		vm.Spec.Template.Spec.Volumes = append(vm.Spec.Template.Spec.Volumes, kubevirtv1.Volume{
			Name: "cloudinit",
			VolumeSource: kubevirtv1.VolumeSource{
				CloudInitNoCloud: &kubevirtv1.CloudInitNoCloudSource{
					UserDataSecretRef: &corev1.LocalObjectReference{Name: secretName},
				},
			},
		})
	}

	if _, err := h.clients.KubeVirt.VirtualMachine(ns).Update(ctx, vm); err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.Status(http.StatusNoContent)
}
