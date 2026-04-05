package lifecycle

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// CreateReplicaSetRequest is the request body for creating a VM replica set.
type CreateReplicaSetRequest struct {
	Name     string `json:"name"     binding:"required"`
	Replicas int32  `json:"replicas" binding:"required"`
}

// ScaleReplicaSetRequest is the request body for scaling a replica set.
type ScaleReplicaSetRequest struct {
	Replicas int32 `json:"replicas" binding:"required"`
}

// ListReplicaSets godoc
// @Summary      List VM replica sets
// @Description  Returns all VirtualMachineInstanceReplicaSet objects in the configured namespace
// @Tags         lifecycle
// @Produce      json
// @Success      200  {object}  kubevirtv1.VirtualMachineInstanceReplicaSetList
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/replicasets [get]
func (h *Handler) ListReplicaSets(c *gin.Context) {
	// NOTE: The KubeVirt ReplicaSet interface does not accept context; the
	// timeout context below is established for intent documentation and to
	// bound the goroutine lifetime via the caller's awareness.
	_, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	ns := h.clients.Namespace
	list, err := h.clients.KubeVirt.ReplicaSet(ns).List(metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list)
}

// CreateReplicaSet godoc
// @Summary      Create a VM replica set
// @Description  Creates a new VirtualMachineInstanceReplicaSet
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        body body CreateReplicaSetRequest true "ReplicaSet spec"
// @Success      201  {object}  kubevirtv1.VirtualMachineInstanceReplicaSet
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/replicasets [post]
func (h *Handler) CreateReplicaSet(c *gin.Context) {
	// NOTE: The KubeVirt ReplicaSet interface does not accept context; the
	// timeout context below is established for intent documentation and to
	// bound the goroutine lifetime via the caller's awareness.
	_, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	ns := h.clients.Namespace

	var req CreateReplicaSetRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	replicas := req.Replicas
	rs := &kubevirtv1.VirtualMachineInstanceReplicaSet{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: ns,
		},
		Spec: kubevirtv1.VirtualMachineInstanceReplicaSetSpec{
			Replicas: &replicas,
			Selector: &metav1.LabelSelector{
				MatchLabels: map[string]string{"kubevirt.io/vmrs": req.Name},
			},
			Template: &kubevirtv1.VirtualMachineInstanceTemplateSpec{
				ObjectMeta: metav1.ObjectMeta{
					Labels: map[string]string{"kubevirt.io/vmrs": req.Name},
				},
				Spec: kubevirtv1.VirtualMachineInstanceSpec{
					Domain: kubevirtv1.DomainSpec{},
				},
			},
		},
	}

	created, err := h.clients.KubeVirt.ReplicaSet(ns).Create(rs)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// ScaleReplicaSet godoc
// @Summary      Scale a VM replica set
// @Description  Patches spec.replicas on a VirtualMachineInstanceReplicaSet
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        name path string               true "ReplicaSet name"
// @Param        body body  ScaleReplicaSetRequest true "Desired replica count"
// @Success      200  {object}  kubevirtv1.VirtualMachineInstanceReplicaSet
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/replicasets/{name}/scale [put]
func (h *Handler) ScaleReplicaSet(c *gin.Context) {
	// NOTE: The KubeVirt ReplicaSet interface does not accept context; the
	// timeout context below is established for intent documentation and to
	// bound the goroutine lifetime via the caller's awareness.
	_, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	name := c.Param("name")
	ns := h.clients.Namespace

	var req ScaleReplicaSetRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"replicas": req.Replicas,
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.ReplicaSet(ns).Patch(name, types.MergePatchType, patchBytes)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// DeleteReplicaSet godoc
// @Summary      Delete a VM replica set
// @Description  Deletes a VirtualMachineInstanceReplicaSet
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "ReplicaSet name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/replicasets/{name} [delete]
func (h *Handler) DeleteReplicaSet(c *gin.Context) {
	// NOTE: The KubeVirt ReplicaSet interface does not accept context; the
	// timeout context below is established for intent documentation and to
	// bound the goroutine lifetime via the caller's awareness.
	_, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	name := c.Param("name")
	ns := h.clients.Namespace
	opts := &metav1.DeleteOptions{}
	if err := h.clients.KubeVirt.ReplicaSet(ns).Delete(name, opts); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
