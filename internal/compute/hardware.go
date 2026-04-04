package compute

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

type tpmRequest struct {
	Enabled    bool `json:"enabled"`
	Persistent bool `json:"persistent"`
}

type uefiRequest struct {
	SecureBoot bool `json:"secureBoot"`
}

type vsockRequest struct {
	Enabled bool `json:"enabled"`
}

type firmwareRequest struct {
	BootloaderType string `json:"bootloaderType"` // "bios" or "efi"
	SecureBoot     bool   `json:"secureBoot"`
}

// GetHardwareConfig godoc
// @Summary      Get hardware config
// @Description  Returns virtual hardware configuration (TPM, UEFI, firmware, VSOCK)
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/hardware [get]
func (h *Handler) GetHardwareConfig(c *gin.Context) {
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"firmware": vm.Spec.Template.Spec.Domain.Firmware,
		"devices":  vm.Spec.Template.Spec.Domain.Devices,
	})
}

// ConfigureTPM godoc
// @Summary      Configure TPM
// @Description  Enables or disables persistent TPM for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body tpmRequest true "TPM config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/hardware/tpm [put]
func (h *Handler) ConfigureTPM(c *gin.Context) {
	var req tpmRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if req.Enabled {
		vm.Spec.Template.Spec.Domain.Devices.TPM = &kubevirtv1.TPMDevice{Persistent: &req.Persistent}
	} else {
		vm.Spec.Template.Spec.Domain.Devices.TPM = nil
	}
	// VirtualMachineInterface.Update does not accept UpdateOptions
	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Update(ctx, vm)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// ConfigureUEFI godoc
// @Summary      Configure UEFI
// @Description  Enables UEFI boot with optional Secure Boot for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body uefiRequest true "UEFI config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/hardware/uefi [put]
func (h *Handler) ConfigureUEFI(c *gin.Context) {
	var req uefiRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"firmware": map[string]interface{}{
							"bootloader": map[string]interface{}{
								"efi": map[string]interface{}{"secureBoot": req.SecureBoot},
							},
						},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}

// ConfigureVSOCK godoc
// @Summary      Configure VSOCK
// @Description  Enables or disables VSOCK for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body vsockRequest true "VSOCK config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/hardware/vsock [put]
func (h *Handler) ConfigureVSOCK(c *gin.Context) {
	var req vsockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"devices": map[string]interface{}{
							"autoattachVSOCK": req.Enabled,
						},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}

// SetFirmware godoc
// @Summary      Set firmware config
// @Description  Sets firmware bootloader type (BIOS or EFI) for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body firmwareRequest true "Firmware config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/hardware/firmware [put]
func (h *Handler) SetFirmware(c *gin.Context) {
	var req firmwareRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	var bootloader interface{}
	if req.BootloaderType == "efi" {
		bootloader = map[string]interface{}{
			"efi": map[string]interface{}{"secureBoot": req.SecureBoot},
		}
	} else {
		bootloader = map[string]interface{}{
			"bios": map[string]interface{}{},
		}
	}
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"firmware": map[string]interface{}{
							"bootloader": bootloader,
						},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}
