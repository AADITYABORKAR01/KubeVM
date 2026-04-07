package storage

import (
	"context"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	cdiv1beta1 "kubevirt.io/containerized-data-importer-api/pkg/apis/core/v1beta1"
)

// CreateDataVolumeRequest is the request body for creating a DataVolume.
type CreateDataVolumeRequest struct {
	Name         string `json:"name" binding:"required"`
	StorageClass string `json:"storageClass"`
	SizeGi       int    `json:"sizeGi" binding:"required"`
	// SourceType: "http"|"registry"|"pvc"|"blank"
	SourceType string `json:"sourceType"`
	SourceURL  string `json:"sourceUrl"`
}

// CreateDataSourceRequest is the request body for creating a DataSource.
type CreateDataSourceRequest struct {
	Name      string `json:"name" binding:"required"`
	PVCName   string `json:"pvcName"`
	Namespace string `json:"namespace"`
}

// ImportProgressResponse is the response body for DataVolume import progress.
type ImportProgressResponse struct {
	Name     string `json:"name"`
	Phase    string `json:"phase"`    // DataVolumePhase: Pending, PVCBound, ImportScheduled, ImportInProgress, Succeeded, Failed, etc.
	Progress string `json:"progress"` // DataVolumeProgress: e.g. "52.00%"
}

// ListDataSources godoc
// @Summary      List CDI DataSources
// @Description  Returns all DataSource objects in the configured namespace
// @Tags         storage
// @Produce      json
// @Success      200  {array}   object
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/cdi/datasources [get]
func (h *Handler) ListDataSources(c *gin.Context) {
	ctx := context.Background()
	list, err := h.clients.KubeVirt.CdiClient().CdiV1beta1().DataSources(h.clients.Namespace).List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list.Items)
}

// CreateDataSource godoc
// @Summary      Create a CDI DataSource
// @Description  Creates a DataSource object pointing at an existing PVC
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        body body CreateDataSourceRequest true "DataSource spec"
// @Success      201  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/cdi/datasources [post]
func (h *Handler) CreateDataSource(c *gin.Context) {
	var req CreateDataSourceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ns := req.Namespace
	if ns == "" {
		ns = h.clients.Namespace
	}

	ds := &cdiv1beta1.DataSource{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: h.clients.Namespace,
		},
		Spec: cdiv1beta1.DataSourceSpec{
			Source: cdiv1beta1.DataSourceSource{
				PVC: &cdiv1beta1.DataVolumeSourcePVC{
					Namespace: ns,
					Name:      req.PVCName,
				},
			},
		},
	}

	ctx := context.Background()
	created, err := h.clients.KubeVirt.CdiClient().CdiV1beta1().DataSources(h.clients.Namespace).Create(ctx, ds, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// DeleteDataSource godoc
// @Summary      Delete a CDI DataSource
// @Description  Deletes a DataSource object by name
// @Tags         storage
// @Produce      json
// @Param        name path string true "DataSource name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/cdi/datasources/{name} [delete]
func (h *Handler) DeleteDataSource(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	err := h.clients.KubeVirt.CdiClient().CdiV1beta1().DataSources(h.clients.Namespace).Delete(ctx, name, metav1.DeleteOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// ListDataVolumes godoc
// @Summary      List CDI DataVolumes
// @Description  Returns all DataVolume objects in the configured namespace
// @Tags         storage
// @Produce      json
// @Success      200  {array}   object
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/cdi/datavolumes [get]
func (h *Handler) ListDataVolumes(c *gin.Context) {
	ctx := context.Background()
	list, err := h.clients.KubeVirt.CdiClient().CdiV1beta1().DataVolumes(h.clients.Namespace).List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list.Items)
}

// CreateDataVolume godoc
// @Summary      Create a CDI DataVolume
// @Description  Creates a DataVolume with the specified source type (http, registry, pvc, or blank)
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        body body CreateDataVolumeRequest true "DataVolume spec"
// @Success      201  {object}  object
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/cdi/datavolumes [post]
func (h *Handler) CreateDataVolume(c *gin.Context) {
	var req CreateDataVolumeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	// Build the data source based on source type
	dvSource := &cdiv1beta1.DataVolumeSource{}
	switch req.SourceType {
	case "http":
		dvSource.HTTP = &cdiv1beta1.DataVolumeSourceHTTP{URL: req.SourceURL}
	case "registry":
		url := req.SourceURL
		dvSource.Registry = &cdiv1beta1.DataVolumeSourceRegistry{URL: &url}
	case "pvc":
		dvSource.PVC = &cdiv1beta1.DataVolumeSourcePVC{
			Namespace: h.clients.Namespace,
			Name:      req.SourceURL,
		}
	case "blank":
		dvSource.Blank = &cdiv1beta1.DataVolumeBlankImage{}
	default:
		dvSource.Blank = &cdiv1beta1.DataVolumeBlankImage{}
	}

	if req.SizeGi <= 0 {
		apierrors.BadRequest(c, "sizeGi must be greater than 0")
		return
	}
	storageSize, err := resource.ParseQuantity(fmt.Sprintf("%dGi", req.SizeGi))
	if err != nil {
		apierrors.BadRequest(c, "invalid storage size: "+err.Error())
		return
	}
	storageSpec := &cdiv1beta1.StorageSpec{
		AccessModes: []corev1.PersistentVolumeAccessMode{corev1.ReadWriteOnce},
		Resources: corev1.ResourceRequirements{
			Requests: corev1.ResourceList{
				corev1.ResourceStorage: storageSize,
			},
		},
	}
	if req.StorageClass != "" {
		storageSpec.StorageClassName = &req.StorageClass
	}

	dv := &cdiv1beta1.DataVolume{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: h.clients.Namespace,
		},
		Spec: cdiv1beta1.DataVolumeSpec{
			Source:  dvSource,
			Storage: storageSpec,
		},
	}

	ctx := context.Background()
	created, err := h.clients.KubeVirt.CdiClient().CdiV1beta1().DataVolumes(h.clients.Namespace).Create(ctx, dv, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// DeleteDataVolume godoc
// @Summary      Delete a CDI DataVolume
// @Description  Deletes a DataVolume object by name
// @Tags         storage
// @Produce      json
// @Param        name path string true "DataVolume name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/cdi/datavolumes/{name} [delete]
func (h *Handler) DeleteDataVolume(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	err := h.clients.KubeVirt.CdiClient().CdiV1beta1().DataVolumes(h.clients.Namespace).Delete(ctx, name, metav1.DeleteOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// GetImportProgress godoc
// @Summary      Get DataVolume import progress
// @Description  Returns the current phase and transfer progress of a DataVolume
// @Tags         storage
// @Produce      json
// @Param        name path string true "DataVolume name"
// @Success      200  {object}  ImportProgressResponse
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/cdi/datavolumes/{name}/progress [get]
func (h *Handler) GetImportProgress(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	dv, err := h.clients.KubeVirt.CdiClient().CdiV1beta1().DataVolumes(h.clients.Namespace).Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	resp := ImportProgressResponse{
		Name:     dv.Name,
		Phase:    string(dv.Status.Phase),
		Progress: string(dv.Status.Progress),
	}
	c.JSON(http.StatusOK, resp)
}
