package admin

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// UpdateKSMRequest is the request body for updating KSM configuration.
type UpdateKSMRequest struct {
	// NodeLabelSelector filters nodes eligible for KSM (matchLabels map).
	NodeLabelSelector map[string]string `json:"nodeLabelSelector"`
}

// GetKSMConfig godoc
// @Summary      Get KSM configuration
// @Description  Returns the KSM configuration from the KubeVirt CR
// @Tags         admin
// @Produce      json
// @Success      200  {object}  object
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/ksm [get]
func (h *Handler) GetKSMConfig(c *gin.Context) {
	kv, err := h.clients.KubeVirt.KubeVirt("kubevirt").Get("kubevirt", &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.JSON(http.StatusOK, kv.Spec.Configuration.KSMConfiguration)
}

// UpdateKSMConfig godoc
// @Summary      Update KSM configuration
// @Description  Updates the KSM configuration in the KubeVirt CR
// @Tags         admin
// @Accept       json
// @Produce      json
// @Param        body  body  UpdateKSMRequest  true  "KSM configuration"
// @Success      200  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/ksm [put]
func (h *Handler) UpdateKSMConfig(c *gin.Context) {
	var req UpdateKSMRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	kv, err := h.clients.KubeVirt.KubeVirt("kubevirt").Get("kubevirt", &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	kv.Spec.Configuration.KSMConfiguration = &kubevirtv1.KSMConfiguration{
		NodeLabelSelector: &metav1.LabelSelector{
			MatchLabels: req.NodeLabelSelector,
		},
	}

	updated, err := h.clients.KubeVirt.KubeVirt("kubevirt").Update(kv)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.JSON(http.StatusOK, updated.Spec.Configuration.KSMConfiguration)
}
