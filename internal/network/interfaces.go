package network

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

// AddInterfaceRequest is the request body for adding a network interface to a VM.
type AddInterfaceRequest struct {
	Name       string `json:"name" binding:"required"`
	Type       string `json:"type"`       // "masquerade"|"bridge"|"sriov"|"slirp"
	Network    string `json:"network"`    // "pod" or multus network name
	MacAddress string `json:"macAddress"`
	Model      string `json:"model"` // "virtio"|"e1000"
}

// UpdateInterfaceRequest is the request body for updating a network interface.
type UpdateInterfaceRequest struct {
	MacAddress string `json:"macAddress"`
	Model      string `json:"model"`
}

// ifaceWithIPs is the ListInterfaces response type; it embeds the KubeVirt
// Interface spec and enriches it with live IP addresses from the VMI status.
type ifaceWithIPs struct {
	kubevirtv1.Interface
	IPAddresses []string `json:"ipAddresses,omitempty"`
}

// ListInterfaces godoc
// @Summary      List VM network interfaces
// @Description  Returns all network interfaces attached to a VirtualMachine, enriched with live IP addresses from the running VMI
// @Tags         network
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {array}   object
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/vms/{name}/interfaces [get]
func (h *Handler) ListInterfaces(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	var specIfaces []kubevirtv1.Interface
	if vm.Spec.Template != nil {
		specIfaces = vm.Spec.Template.Spec.Domain.Devices.Interfaces
	}
	if specIfaces == nil {
		specIfaces = []kubevirtv1.Interface{}
	}

	// Try to get live IP addresses from the VMI status.
	// If the VM is stopped there is no VMI, so we silently ignore the error.
	ipMap := make(map[string][]string)
	vmi, vmiErr := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if vmiErr == nil {
		for _, vi := range vmi.Status.Interfaces {
			seen := make(map[string]bool)
			for _, ip := range append([]string{vi.IP}, vi.IPs...) {
				if ip != "" && !seen[ip] {
					seen[ip] = true
					ipMap[vi.Name] = append(ipMap[vi.Name], ip)
				}
			}
		}
	}

	result := make([]ifaceWithIPs, len(specIfaces))
	for i, iface := range specIfaces {
		result[i] = ifaceWithIPs{Interface: iface, IPAddresses: ipMap[iface.Name]}
	}
	c.JSON(http.StatusOK, result)
}

// AddInterface godoc
// @Summary      Add a network interface to a VM
// @Description  Appends a new network interface and network source to a VirtualMachine spec
// @Tags         network
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body AddInterfaceRequest true "Interface spec"
// @Success      200  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/vms/{name}/interfaces [post]
func (h *Handler) AddInterface(c *gin.Context) {
	name := c.Param("name")
	var req AddInterfaceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// Build the interface binding method.
	iface := kubevirtv1.Interface{
		Name:  req.Name,
		Model: req.Model,
	}
	if req.MacAddress != "" {
		iface.MacAddress = req.MacAddress
	}
	switch req.Type {
	case "bridge":
		iface.InterfaceBindingMethod = kubevirtv1.InterfaceBindingMethod{Bridge: &kubevirtv1.InterfaceBridge{}}
	case "sriov":
		iface.InterfaceBindingMethod = kubevirtv1.InterfaceBindingMethod{SRIOV: &kubevirtv1.InterfaceSRIOV{}}
	case "slirp":
		iface.InterfaceBindingMethod = kubevirtv1.InterfaceBindingMethod{Slirp: &kubevirtv1.InterfaceSlirp{}}
	default:
		iface.InterfaceBindingMethod = kubevirtv1.InterfaceBindingMethod{Masquerade: &kubevirtv1.InterfaceMasquerade{}}
	}

	// Build the network source.
	network := kubevirtv1.Network{Name: req.Name}
	if req.Network == "pod" || req.Network == "" {
		network.NetworkSource = kubevirtv1.NetworkSource{Pod: &kubevirtv1.PodNetwork{}}
	} else {
		network.NetworkSource = kubevirtv1.NetworkSource{
			Multus: &kubevirtv1.MultusNetwork{NetworkName: req.Network},
		}
	}

	if vm.Spec.Template == nil {
		apierrors.BadRequest(c, "VM template spec is nil")
		return
	}
	vm.Spec.Template.Spec.Domain.Devices.Interfaces = append(vm.Spec.Template.Spec.Domain.Devices.Interfaces, iface)
	vm.Spec.Template.Spec.Networks = append(vm.Spec.Template.Spec.Networks, network)

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"devices": map[string]interface{}{
							"interfaces": vm.Spec.Template.Spec.Domain.Devices.Interfaces,
						},
					},
					"networks": vm.Spec.Template.Spec.Networks,
				},
			},
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// RemoveInterface godoc
// @Summary      Remove a network interface from a VM
// @Description  Removes a network interface and its network source from a VirtualMachine spec
// @Tags         network
// @Produce      json
// @Param        name  path string true "VM name"
// @Param        iface path string true "Interface name"
// @Success      200  {object}  object
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/vms/{name}/interfaces/{iface} [delete]
func (h *Handler) RemoveInterface(c *gin.Context) {
	name := c.Param("name")
	ifaceName := c.Param("iface")

	ctx := context.Background()
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		apierrors.NotFound(c, "interface", ifaceName)
		return
	}

	// Filter out the interface.
	newIfaces := make([]kubevirtv1.Interface, 0, len(vm.Spec.Template.Spec.Domain.Devices.Interfaces))
	for _, i := range vm.Spec.Template.Spec.Domain.Devices.Interfaces {
		if i.Name != ifaceName {
			newIfaces = append(newIfaces, i)
		}
	}
	// Filter out the corresponding network.
	newNetworks := make([]kubevirtv1.Network, 0, len(vm.Spec.Template.Spec.Networks))
	for _, n := range vm.Spec.Template.Spec.Networks {
		if n.Name != ifaceName {
			newNetworks = append(newNetworks, n)
		}
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"devices": map[string]interface{}{
							"interfaces": newIfaces,
						},
					},
					"networks": newNetworks,
				},
			},
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// UpdateInterface godoc
// @Summary      Update a network interface on a VM
// @Description  Updates mutable fields (macAddress, model) of a network interface on a VirtualMachine
// @Tags         network
// @Accept       json
// @Produce      json
// @Param        name  path string true "VM name"
// @Param        iface path string true "Interface name"
// @Param        body  body UpdateInterfaceRequest true "Fields to update"
// @Success      200  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/vms/{name}/interfaces/{iface} [put]
func (h *Handler) UpdateInterface(c *gin.Context) {
	name := c.Param("name")
	ifaceName := c.Param("iface")

	var req UpdateInterfaceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		apierrors.NotFound(c, "interface", ifaceName)
		return
	}

	found := false
	ifaces := vm.Spec.Template.Spec.Domain.Devices.Interfaces
	for i := range ifaces {
		if ifaces[i].Name == ifaceName {
			if req.MacAddress != "" {
				ifaces[i].MacAddress = req.MacAddress
			}
			if req.Model != "" {
				ifaces[i].Model = req.Model
			}
			found = true
			break
		}
	}
	if !found {
		apierrors.NotFound(c, "interface", ifaceName)
		return
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"devices": map[string]interface{}{
							"interfaces": ifaces,
						},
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

	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}
