package network

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	networkingv1 "k8s.io/api/networking/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
)

// CreateNetworkPolicyRequest is the request body for creating a NetworkPolicy.
type CreateNetworkPolicyRequest struct {
	Name        string            `json:"name" binding:"required"`
	PodSelector map[string]string `json:"podSelector"`
	Ingress     []interface{}     `json:"ingress"`
	Egress      []interface{}     `json:"egress"`
}

// ListNetworkPolicies godoc
// @Summary      List network policies
// @Description  Returns all NetworkPolicy objects in the configured namespace
// @Tags         network
// @Produce      json
// @Success      200  {array}   networkingv1.NetworkPolicy
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/policies [get]
func (h *Handler) ListNetworkPolicies(c *gin.Context) {
	ctx := context.Background()
	list, err := h.clients.Kubernetes.NetworkingV1().NetworkPolicies(h.clients.Namespace).List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list)
}

// CreateNetworkPolicy godoc
// @Summary      Create a network policy
// @Description  Creates a new NetworkPolicy in the configured namespace
// @Tags         network
// @Accept       json
// @Produce      json
// @Param        body body CreateNetworkPolicyRequest true "NetworkPolicy spec"
// @Success      201  {object}  networkingv1.NetworkPolicy
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/policies [post]
func (h *Handler) CreateNetworkPolicy(c *gin.Context) {
	var req CreateNetworkPolicyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	policy := &networkingv1.NetworkPolicy{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: h.clients.Namespace,
		},
		Spec: networkingv1.NetworkPolicySpec{
			PodSelector: metav1.LabelSelector{
				MatchLabels: req.PodSelector,
			},
		},
	}

	ctx := context.Background()
	created, err := h.clients.Kubernetes.NetworkingV1().NetworkPolicies(h.clients.Namespace).Create(
		ctx, policy, metav1.CreateOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// DeleteNetworkPolicy godoc
// @Summary      Delete a network policy
// @Description  Deletes a NetworkPolicy from the configured namespace
// @Tags         network
// @Produce      json
// @Param        name path string true "NetworkPolicy name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /network/policies/{name} [delete]
func (h *Handler) DeleteNetworkPolicy(c *gin.Context) {
	name := c.Param("name")
	ctx := context.Background()
	err := h.clients.Kubernetes.NetworkingV1().NetworkPolicies(h.clients.Namespace).Delete(
		ctx, name, metav1.DeleteOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
