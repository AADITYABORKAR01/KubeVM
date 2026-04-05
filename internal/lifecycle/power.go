package lifecycle

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	gorqlite "github.com/rqlite/gorqlite"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// StartVM godoc
// @Summary      Start a virtual machine
// @Description  Sends a start request to the VirtualMachine
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/start [post]
func (h *Handler) StartVM(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachine(ns).Start(ctx, name, &kubevirtv1.StartOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// StopVM godoc
// @Summary      Stop a virtual machine
// @Description  Sends a stop request to the VirtualMachine
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/stop [post]
func (h *Handler) StopVM(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachine(ns).Stop(ctx, name, &kubevirtv1.StopOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// RestartVM godoc
// @Summary      Restart a virtual machine
// @Description  Sends a restart request to the VirtualMachine
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/restart [post]
func (h *Handler) RestartVM(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachine(ns).Restart(ctx, name, &kubevirtv1.RestartOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// PauseVM godoc
// @Summary      Pause a virtual machine instance
// @Description  Sends a pause request to the VirtualMachineInstance
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/pause [post]
func (h *Handler) PauseVM(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachineInstance(ns).Pause(ctx, name, &kubevirtv1.PauseOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// ResumeVM godoc
// @Summary      Resume a paused virtual machine instance
// @Description  Sends an unpause request to the VirtualMachineInstance
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/resume [post]
func (h *Handler) ResumeVM(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachineInstance(ns).Unpause(ctx, name, &kubevirtv1.UnpauseOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// ResetVM godoc
// @Summary      Reset a virtual machine
// @Description  Triggers a hard reset by patching the VM template annotations
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  kubevirtv1.VirtualMachine
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/reset [post]
func (h *Handler) ResetVM(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"metadata": map[string]interface{}{
					"annotations": map[string]interface{}{
						"kubectl.kubernetes.io/last-applied-configuration": time.Now().UTC().Format(time.RFC3339),
					},
				},
			},
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}
	updated, err := h.clients.KubeVirt.VirtualMachine(ns).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// ConsoleAccessResponse is the response body for console/VNC access.
type ConsoleAccessResponse struct {
	WSURL string `json:"wsUrl"`
}

// GetConsoleAccess godoc
// @Summary      Get console access URL for a VM
// @Description  Returns a WebSocket URL for serial console access
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  ConsoleAccessResponse
// @Failure      404  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/console [post]
func (h *Handler) GetConsoleAccess(c *gin.Context) {
	name := c.Param("name")
	ns := h.clients.Namespace
	wsURL := fmt.Sprintf(
		"/apis/subresources.kubevirt.io/v1/namespaces/%s/virtualmachineinstances/%s/console",
		ns, name,
	)
	c.JSON(http.StatusOK, ConsoleAccessResponse{WSURL: wsURL})
}

// GetVNCAccess godoc
// @Summary      Get VNC access URL for a VM
// @Description  Returns a WebSocket URL for VNC access
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  ConsoleAccessResponse
// @Failure      404  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/vnc [post]
func (h *Handler) GetVNCAccess(c *gin.Context) {
	name := c.Param("name")
	ns := h.clients.Namespace
	wsURL := fmt.Sprintf(
		"/apis/subresources.kubevirt.io/v1/namespaces/%s/virtualmachineinstances/%s/vnc",
		ns, name,
	)
	c.JSON(http.StatusOK, ConsoleAccessResponse{WSURL: wsURL})
}

// InjectSSHKeyRequest is the request body for injecting an SSH key.
type InjectSSHKeyRequest struct {
	SSHKeyID string `json:"sshKeyId" binding:"required"`
}

// InjectSSHKey godoc
// @Summary      Inject an SSH key into a VM's cloud-init config
// @Description  Fetches the SSH key from rqlite and adds it to the VM's cloud-init Secret
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        name path  string             true "VM name"
// @Param        body body  InjectSSHKeyRequest true "SSH key ID"
// @Success      204
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/ssh [post]
func (h *Handler) InjectSSHKey(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace

	var req InjectSSHKeyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	// Fetch the public key from rqlite.
	results, err := h.db.Query([]gorqlite.ParameterizedStatement{{
		Query:     "SELECT public_key FROM ssh_keys WHERE id = ?",
		Arguments: []interface{}{req.SSHKeyID},
	}})
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}
	if len(results) == 0 || results[0].NumRows() == 0 {
		apierrors.NotFound(c, "ssh_key", req.SSHKeyID)
		return
	}
	var pubKey string
	results[0].Next()
	if err := results[0].Scan(&pubKey); err != nil {
		apierrors.InternalError(c, err)
		return
	}

	// Get the cloud-init Secret for this VM.
	secretName := name + "-cloud-init"
	secret, err := h.clients.Kubernetes.CoreV1().Secrets(ns).Get(ctx, secretName, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// Safe read with nil check first.
	existingUserData := ""
	if secret.Data != nil {
		existingUserData = string(secret.Data["userData"])
	}

	// Build the SSH key injection - append to existing cloud-init if present.
	sshLine := fmt.Sprintf("\nssh_authorized_keys:\n  - %s\n", pubKey)
	var newUserData string
	if existingUserData == "" {
		newUserData = "#cloud-config" + sshLine
	} else if strings.Contains(existingUserData, "ssh_authorized_keys:") {
		// Already has ssh_authorized_keys section - append the key.
		newUserData = existingUserData + "  - " + pubKey + "\n"
	} else {
		newUserData = existingUserData + sshLine
	}

	// Ensure Data map exists before writing.
	if secret.Data == nil {
		secret.Data = make(map[string][]byte)
	}
	secret.Data["userData"] = []byte(newUserData)

	if _, err := h.clients.Kubernetes.CoreV1().Secrets(ns).Update(ctx, secret, metav1.UpdateOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// Ensure the VM's cloudinit volume references this Secret.
	vm, err := h.clients.KubeVirt.VirtualMachine(ns).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		apierrors.InternalError(c, fmt.Errorf("VM has no template spec"))
		return
	}
	for i := range vm.Spec.Template.Spec.Volumes {
		if vm.Spec.Template.Spec.Volumes[i].CloudInitNoCloud != nil {
			vm.Spec.Template.Spec.Volumes[i].CloudInitNoCloud = &kubevirtv1.CloudInitNoCloudSource{
				UserDataSecretRef: &corev1.LocalObjectReference{Name: secretName},
			}
		}
	}
	if _, err := h.clients.KubeVirt.VirtualMachine(ns).Update(ctx, vm); err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.Status(http.StatusNoContent)
}
