package middleware

import (
	"net/http"
	"runtime/debug"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	"go.uber.org/zap"
)

// Recovery returns a Gin middleware that recovers from panics.
func Recovery(logger *zap.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if r := recover(); r != nil {
				logger.Error("panic recovered",
					zap.Any("error", r),
					zap.String("stack", string(debug.Stack())),
				)
				c.AbortWithStatusJSON(http.StatusInternalServerError, apierrors.APIError{
					Error: "internal server error",
					Code:  "PANIC",
				})
			}
		}()
		c.Next()
	}
}
