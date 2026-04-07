package admin

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
)

// NodeInfo is the enriched node response including VMI count.
type NodeInfo struct {
	Name      string                `json:"name"`
	Status    string                `json:"status"`
	VMICount  int                   `json:"vmiCount"`
	Labels    map[string]string     `json:"labels"`
	Addresses []corev1.NodeAddress  `json:"addresses"`
}

// ListNodes godoc
// @Summary      List nodes
// @Description  Returns all Kubernetes nodes with their VMI counts
// @Tags         admin
// @Produce      json
// @Success      200  {array}   NodeInfo
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/nodes [get]
func (h *Handler) ListNodes(c *gin.Context) {
	ctx := context.Background()

	nodes, err := h.clients.Kubernetes.CoreV1().Nodes().List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	// List all VMIs to count per node
	vmiList, err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).List(ctx, &metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	vmiCountByNode := make(map[string]int)
	for _, vmi := range vmiList.Items {
		if vmi.Status.NodeName != "" {
			vmiCountByNode[vmi.Status.NodeName]++
		}
	}

	result := make([]NodeInfo, 0, len(nodes.Items))
	for _, node := range nodes.Items {
		nodeStatus := "Ready"
		for _, cond := range node.Status.Conditions {
			if cond.Type == corev1.NodeReady && cond.Status != corev1.ConditionTrue {
				nodeStatus = "NotReady"
				break
			}
		}
		result = append(result, NodeInfo{
			Name:      node.Name,
			Status:    nodeStatus,
			VMICount:  vmiCountByNode[node.Name],
			Labels:    node.Labels,
			Addresses: node.Status.Addresses,
		})
	}

	c.JSON(http.StatusOK, result)
}

// SetNodeMaintenance godoc
// @Summary      Set node maintenance
// @Description  Cordons a node and adds the unschedulable taint to put it in maintenance mode
// @Tags         admin
// @Produce      json
// @Param        name  path  string  true  "Node name"
// @Success      200  {object}  NodeInfo
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/nodes/{name}/maintenance [put]
func (h *Handler) SetNodeMaintenance(c *gin.Context) {
	name := c.Param("name")
	ctx := context.Background()

	node, err := h.clients.Kubernetes.CoreV1().Nodes().Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	node.Spec.Unschedulable = true

	// Add maintenance taint if not already present
	maintenanceTaint := corev1.Taint{
		Key:    "node.kubernetes.io/unschedulable",
		Effect: corev1.TaintEffectNoSchedule,
	}
	hasTaint := false
	for _, t := range node.Spec.Taints {
		if t.Key == maintenanceTaint.Key && t.Effect == maintenanceTaint.Effect {
			hasTaint = true
			break
		}
	}
	if !hasTaint {
		node.Spec.Taints = append(node.Spec.Taints, maintenanceTaint)
	}

	updated, err := h.clients.Kubernetes.CoreV1().Nodes().Update(ctx, node, metav1.UpdateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.JSON(http.StatusOK, NodeInfo{
		Name:   updated.Name,
		Status: "Maintenance",
		Labels: updated.Labels,
	})
}

// ClearNodeMaintenance godoc
// @Summary      Clear node maintenance
// @Description  Uncordons a node and removes the unschedulable taint
// @Tags         admin
// @Produce      json
// @Param        name  path  string  true  "Node name"
// @Success      200  {object}  NodeInfo
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/nodes/{name}/maintenance [delete]
func (h *Handler) ClearNodeMaintenance(c *gin.Context) {
	name := c.Param("name")
	ctx := context.Background()

	node, err := h.clients.Kubernetes.CoreV1().Nodes().Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	node.Spec.Unschedulable = false

	// Remove the maintenance taint
	filtered := node.Spec.Taints[:0]
	for _, t := range node.Spec.Taints {
		if !(t.Key == "node.kubernetes.io/unschedulable" && t.Effect == corev1.TaintEffectNoSchedule) {
			filtered = append(filtered, t)
		}
	}
	node.Spec.Taints = filtered

	updated, err := h.clients.Kubernetes.CoreV1().Nodes().Update(ctx, node, metav1.UpdateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	nodeStatus := "Ready"
	for _, cond := range updated.Status.Conditions {
		if cond.Type == corev1.NodeReady && cond.Status != corev1.ConditionTrue {
			nodeStatus = "NotReady"
			break
		}
	}

	c.JSON(http.StatusOK, NodeInfo{
		Name:   updated.Name,
		Status: nodeStatus,
		Labels: updated.Labels,
	})
}

// ListVMsOnNode godoc
// @Summary      List VMs on a node
// @Description  Returns all VirtualMachineInstances running on a specific node
// @Tags         admin
// @Produce      json
// @Param        name  path  string  true  "Node name"
// @Success      200  {array}   object
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/nodes/{name}/vms [get]
func (h *Handler) ListVMsOnNode(c *gin.Context) {
	name := c.Param("name")
	ctx := context.Background()

	vmiList, err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).List(ctx, &metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	filtered := vmiList.Items[:0]
	for _, vmi := range vmiList.Items {
		if vmi.Status.NodeName == name {
			filtered = append(filtered, vmi)
		}
	}

	c.JSON(http.StatusOK, filtered)
}
