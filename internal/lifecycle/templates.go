package lifecycle

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

const templateLabel = "industrial.io/template"

// CreateTemplateRequest is the request body for creating a VM template.
type CreateTemplateRequest struct {
	Name        string            `json:"name"      binding:"required"`
	Namespace   string            `json:"namespace"`
	CPUCores    uint32            `json:"cpuCores"  binding:"required,min=1"`
	MemoryMB    int64             `json:"memoryMb"  binding:"required,min=512"`
	Labels      map[string]string `json:"labels"`
	Annotations map[string]string `json:"annotations"`
}

// InstantiateTemplateRequest is the request body for instantiating a template.
type InstantiateTemplateRequest struct {
	VMName string `json:"vmName" binding:"required"`
}

// ListTemplates godoc
// @Summary      List VM templates
// @Description  Returns all VirtualMachine objects labelled as templates
// @Tags         lifecycle
// @Produce      json
// @Success      200  {object}  object
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/templates [get]
func (h *Handler) ListTemplates(c *gin.Context) {
	ctx := context.Background()
	ns := h.clients.Namespace
	list, err := h.clients.KubeVirt.VirtualMachine(ns).List(ctx, &metav1.ListOptions{
		LabelSelector: templateLabel + "=true",
	})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list)
}

// CreateTemplate godoc
// @Summary      Create a VM template
// @Description  Creates a VirtualMachine with the template label set
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        body body CreateTemplateRequest true "Template spec"
// @Success      201  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/templates [post]
func (h *Handler) CreateTemplate(c *gin.Context) {
	ctx := context.Background()

	var req CreateTemplateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ns := req.Namespace
	if ns == "" {
		ns = h.clients.Namespace
	}

	if req.Labels == nil {
		req.Labels = make(map[string]string)
	}
	req.Labels[templateLabel] = "true"

	running := false
	memReq := resource.NewQuantity(req.MemoryMB*1024*1024, resource.BinarySI)
	maxMemReq := resource.NewQuantity(req.MemoryMB*1024*1024*4, resource.BinarySI)
	diskName := req.Name + "-disk"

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
						CPU: &kubevirtv1.CPU{Cores: req.CPUCores, Sockets: 1, MaxSockets: 4},
						Memory: &kubevirtv1.Memory{
							Guest:    memReq,
							MaxGuest: maxMemReq,
						},
						Resources: kubevirtv1.ResourceRequirements{
							Requests: corev1.ResourceList{
								corev1.ResourceMemory: *memReq,
							},
						},
						Devices: kubevirtv1.Devices{
							Disks: []kubevirtv1.Disk{
								{Name: diskName, DiskDevice: kubevirtv1.DiskDevice{Disk: &kubevirtv1.DiskTarget{Bus: "virtio"}}},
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
								ContainerDisk: &kubevirtv1.ContainerDiskSource{Image: "placeholder:latest"},
							},
						},
					},
				},
			},
		},
	}

	created, err := h.clients.KubeVirt.VirtualMachine(ns).Create(ctx, vm)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// GetTemplate godoc
// @Summary      Get a VM template
// @Description  Returns a specific VirtualMachine template
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "Template name"
// @Success      200  {object}  object
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/templates/{name} [get]
func (h *Handler) GetTemplate(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	vm, err := h.clients.KubeVirt.VirtualMachine(ns).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, vm)
}

// DeleteTemplate godoc
// @Summary      Delete a VM template
// @Description  Deletes a VirtualMachine template
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "Template name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/templates/{name} [delete]
func (h *Handler) DeleteTemplate(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachine(ns).Delete(ctx, name, &metav1.DeleteOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// InstantiateTemplate godoc
// @Summary      Instantiate a VM template
// @Description  Creates a new VirtualMachine from a template by deep-copying and renaming it
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        name path string                   true "Template name"
// @Param        body body  InstantiateTemplateRequest true "New VM name"
// @Success      201  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/templates/{name}/instantiate [post]
func (h *Handler) InstantiateTemplate(c *gin.Context) {
	ctx := context.Background()
	templateName := c.Param("name")
	ns := h.clients.Namespace

	var req InstantiateTemplateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	tmpl, err := h.clients.KubeVirt.VirtualMachine(ns).Get(ctx, templateName, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	newVM := tmpl.DeepCopy()

	// Reset metadata for the new VM.
	newVM.Name = req.VMName
	newVM.ResourceVersion = ""
	newVM.UID = ""
	newVM.Generation = 0
	newVM.CreationTimestamp = metav1.Time{}

	// Remove the template label.
	if newVM.Labels != nil {
		delete(newVM.Labels, templateLabel)
	}

	// Ensure the VM starts in a stopped state.
	running := false
	newVM.Spec.Running = &running
	newVM.Spec.RunStrategy = nil

	created, err := h.clients.KubeVirt.VirtualMachine(ns).Create(ctx, newVM)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}
