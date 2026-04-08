package network

// NOTE: KubeVirt client-go v1.2.0 VirtualMachineInstanceInterface does NOT expose
// dedicated AddInterface / RemoveInterface hotplug methods. The interface only provides
// AddVolume / RemoveVolume for storage hotplug. Network interface hotplug is not yet
// surfaced as a typed helper in this version of the client.
//
// The implementation below patches the VirtualMachineInstance spec directly via
// VirtualMachineInstanceInterface.Patch (MergePatch) to hotplug / unplug an interface.
// This matches the approach used by the KubeVirt API server when it processes the
// subresource — the VMI spec.domain.devices.interfaces and spec.networks arrays are
// updated at runtime and picked up by the virt-handler.

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// HotplugInterface godoc
// @Summary      Hotplug a network interface into a running VM
// @Description  Reads the interface configuration from the VM spec and patches the running VMI to hot-attach it.
//
//	Note: kubevirt.io/client-go v1.2.0 does not expose a typed AddInterface subresource helper;
//	this handler patches the VMI spec directly via MergePatch.
//
// @Tags         network
// @Produce      json
// @Param        name  path string true "VM name"
// @Param        iface path string true "Interface name to hotplug"
// @Success      200  {object}  object
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/vms/{name}/interfaces/{iface}/hotplug [post]
func (h *Handler) HotplugInterface(c *gin.Context) {
	name := c.Param("name")
	ifaceName := c.Param("iface")

	ctx := context.Background()

	// Look up the interface configuration from the VM spec so no request body is needed.
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	var vmIface *kubevirtv1.Interface
	var vmNetwork *kubevirtv1.Network
	if vm.Spec.Template != nil {
		for i := range vm.Spec.Template.Spec.Domain.Devices.Interfaces {
			if vm.Spec.Template.Spec.Domain.Devices.Interfaces[i].Name == ifaceName {
				cp := vm.Spec.Template.Spec.Domain.Devices.Interfaces[i]
				vmIface = &cp
				break
			}
		}
		for i := range vm.Spec.Template.Spec.Networks {
			if vm.Spec.Template.Spec.Networks[i].Name == ifaceName {
				cp := vm.Spec.Template.Spec.Networks[i]
				vmNetwork = &cp
				break
			}
		}
	}
	if vmIface == nil {
		apierrors.NotFound(c, "interface", ifaceName)
		return
	}

	vmi, err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	newIfaces := append(vmi.Spec.Domain.Devices.Interfaces, *vmIface)
	newNetworks := vmi.Spec.Networks
	if vmNetwork != nil {
		newNetworks = append(newNetworks, *vmNetwork)
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"domain": map[string]interface{}{
				"devices": map[string]interface{}{
					"interfaces": newIfaces,
				},
			},
			"networks": newNetworks,
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// UnplugInterface godoc
// @Summary      Unplug a network interface from a running VM
// @Description  Patches the VirtualMachineInstance spec to remove a network interface at runtime.
//
//	Note: kubevirt.io/client-go v1.2.0 does not expose a typed RemoveInterface subresource helper;
//	this handler patches the VMI spec directly via MergePatch.
//
// @Tags         network
// @Produce      json
// @Param        name  path string true "VM name"
// @Param        iface path string true "Interface name to unplug"
// @Success      200  {object}  object
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/vms/{name}/interfaces/{iface}/hotplug [delete]
func (h *Handler) UnplugInterface(c *gin.Context) {
	name := c.Param("name")
	ifaceName := c.Param("iface")

	ctx := context.Background()
	vmi, err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// Filter out the interface.
	newIfaces := make([]kubevirtv1.Interface, 0, len(vmi.Spec.Domain.Devices.Interfaces))
	for _, i := range vmi.Spec.Domain.Devices.Interfaces {
		if i.Name != ifaceName {
			newIfaces = append(newIfaces, i)
		}
	}
	// Filter out the corresponding network.
	newNetworks := make([]kubevirtv1.Network, 0, len(vmi.Spec.Networks))
	for _, n := range vmi.Spec.Networks {
		if n.Name != ifaceName {
			newNetworks = append(newNetworks, n)
		}
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"domain": map[string]interface{}{
				"devices": map[string]interface{}{
					"interfaces": newIfaces,
				},
			},
			"networks": newNetworks,
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}
