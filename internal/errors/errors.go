package apierrors

import (
	"net/http"

	"github.com/gin-gonic/gin"
	k8serrors "k8s.io/apimachinery/pkg/api/errors"
)

// APIError is the standard error response shape for all endpoints.
type APIError struct {
	Error   string `json:"error"`
	Code    string `json:"code"`
	Details string `json:"details,omitempty"`
}

// NotFound sends a 404 response.
func NotFound(c *gin.Context, resource, name string) {
	c.JSON(http.StatusNotFound, APIError{
		Error:   resource + " not found",
		Code:    "NOT_FOUND",
		Details: resource + " '" + name + "' does not exist",
	})
}

// BadRequest sends a 400 response.
func BadRequest(c *gin.Context, msg string) {
	c.JSON(http.StatusBadRequest, APIError{
		Error: msg,
		Code:  "BAD_REQUEST",
	})
}

// InternalError sends a 500 response.
func InternalError(c *gin.Context, err error) {
	c.JSON(http.StatusInternalServerError, APIError{
		Error:   "internal server error",
		Code:    "INTERNAL_ERROR",
		Details: err.Error(),
	})
}

// K8sError maps Kubernetes API errors to appropriate HTTP status codes.
func K8sError(c *gin.Context, err error) {
	switch {
	case k8serrors.IsNotFound(err):
		c.JSON(http.StatusNotFound, APIError{
			Error:   "resource not found",
			Code:    "NOT_FOUND",
			Details: err.Error(),
		})
	case k8serrors.IsAlreadyExists(err):
		c.JSON(http.StatusConflict, APIError{
			Error:   "resource already exists",
			Code:    "ALREADY_EXISTS",
			Details: err.Error(),
		})
	case k8serrors.IsInvalid(err):
		c.JSON(http.StatusUnprocessableEntity, APIError{
			Error:   "invalid resource specification",
			Code:    "INVALID",
			Details: err.Error(),
		})
	case k8serrors.IsForbidden(err):
		c.JSON(http.StatusForbidden, APIError{
			Error:   "forbidden",
			Code:    "FORBIDDEN",
			Details: err.Error(),
		})
	default:
		c.JSON(http.StatusInternalServerError, APIError{
			Error:   "kubernetes error",
			Code:    "K8S_ERROR",
			Details: err.Error(),
		})
	}
}
