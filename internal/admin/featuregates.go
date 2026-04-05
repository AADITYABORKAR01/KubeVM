package admin

import (
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// knownFeatureGates is the list of all known KubeVirt feature gates.
var knownFeatureGates = []string{
	"LiveMigration", "CPUManager", "HypervStrictCheck", "GPU", "HostDevices",
	"HostDisk", "Macvtap", "Passt", "HotplugVolumes", "VMExport",
	"VMPersistentState", "VSOCK", "HotplugNICs", "VMLiveUpdateFeatures",
	"DecentralizedLiveMigration", "AutoResourceLimitsGate",
}

// FeatureGateStatus describes a single feature gate and its enabled state.
type FeatureGateStatus struct {
	Name    string `json:"name"`
	Enabled bool   `json:"enabled"`
}

// SetFeatureGateRequest is the request body for enabling or disabling a feature gate.
type SetFeatureGateRequest struct {
	Enabled bool `json:"enabled"`
}

// ListFeatureGates godoc
// @Summary      List feature gates
// @Description  Returns all known KubeVirt feature gates and their enabled state
// @Tags         admin
// @Produce      json
// @Success      200  {array}   FeatureGateStatus
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/featuregates [get]
func (h *Handler) ListFeatureGates(c *gin.Context) {
	kv, err := h.clients.KubeVirt.KubeVirt("kubevirt").Get("kubevirt", &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	enabledSet := make(map[string]bool)
	if kv.Spec.Configuration.DeveloperConfiguration != nil {
		for _, gate := range kv.Spec.Configuration.DeveloperConfiguration.FeatureGates {
			enabledSet[gate] = true
		}
	}

	result := make([]FeatureGateStatus, 0, len(knownFeatureGates))
	for _, gate := range knownFeatureGates {
		result = append(result, FeatureGateStatus{
			Name:    gate,
			Enabled: enabledSet[gate],
		})
	}

	c.JSON(http.StatusOK, result)
}

// SetFeatureGate godoc
// @Summary      Set a feature gate
// @Description  Enables or disables a specific KubeVirt feature gate
// @Tags         admin
// @Accept       json
// @Produce      json
// @Param        gate  path  string               true  "Feature gate name"
// @Param        body  body  SetFeatureGateRequest true  "Enable or disable"
// @Success      200  {object}  FeatureGateStatus
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/featuregates/{gate} [put]
func (h *Handler) SetFeatureGate(c *gin.Context) {
	gateName := c.Param("gate")

	var req SetFeatureGateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	kv, err := h.clients.KubeVirt.KubeVirt("kubevirt").Get("kubevirt", &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// Ensure DeveloperConfiguration exists
	if kv.Spec.Configuration.DeveloperConfiguration == nil {
		kv.Spec.Configuration.DeveloperConfiguration = &kubevirtv1.DeveloperConfiguration{}
	}

	gates := kv.Spec.Configuration.DeveloperConfiguration.FeatureGates
	if req.Enabled {
		// Add gate if not already present
		found := false
		for _, g := range gates {
			if g == gateName {
				found = true
				break
			}
		}
		if !found {
			gates = append(gates, gateName)
		}
	} else {
		// Remove gate if present
		filtered := gates[:0]
		for _, g := range gates {
			if g != gateName {
				filtered = append(filtered, g)
			}
		}
		gates = filtered
	}
	kv.Spec.Configuration.DeveloperConfiguration.FeatureGates = gates

	_, err = h.clients.KubeVirt.KubeVirt("kubevirt").Update(kv)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.JSON(http.StatusOK, FeatureGateStatus{
		Name:    gateName,
		Enabled: req.Enabled,
	})
}
