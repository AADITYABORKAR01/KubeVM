// @title           Industrial Cloud API
// @version         1.0
// @description     KubeVirt-backed cloud provider API for managing virtual machines
// @host            localhost:8080
// @BasePath        /api/v1
// @schemes         http https

package main

import (
	"fmt"
	"os"
	"os/signal"
	"syscall"

	"github.com/gin-gonic/gin"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"

	_ "github.com/mayankgongal/industrial-project/api/docs" // swaggo generated docs

	"github.com/mayankgongal/industrial-project/internal/admin"
	"github.com/mayankgongal/industrial-project/internal/compute"
	"github.com/mayankgongal/industrial-project/internal/config"
	"github.com/mayankgongal/industrial-project/internal/db"
	"github.com/mayankgongal/industrial-project/internal/distros"
	"github.com/mayankgongal/industrial-project/internal/events"
	"github.com/mayankgongal/industrial-project/internal/k8s"
	"github.com/mayankgongal/industrial-project/internal/lifecycle"
	"github.com/mayankgongal/industrial-project/internal/middleware"
	"github.com/mayankgongal/industrial-project/internal/network"
	"github.com/mayankgongal/industrial-project/internal/storage"
)

func main() {
	// 1. Load config
	cfg, err := config.Load()
	if err != nil {
		fmt.Fprintf(os.Stderr, "failed to load config: %v\n", err)
		os.Exit(1)
	}

	// 2. Init logger
	logger := initLogger(cfg.Log.Level)
	defer logger.Sync()

	// 3. Init rqlite DB + migrate
	database, err := db.New(cfg.Rqlite.Addr)
	if err != nil {
		logger.Fatal("failed to connect to rqlite", zap.Error(err))
	}
	defer database.Close()

	if err := database.Migrate(); err != nil {
		logger.Fatal("failed to run migrations", zap.Error(err))
	}
	logger.Info("database migrations complete")

	// 4. Init k8s + kubevirt clients
	clients, err := k8s.New(cfg)
	if err != nil {
		logger.Fatal("failed to create kubernetes clients", zap.Error(err))
	}
	logger.Info("kubernetes clients initialized", zap.String("namespace", clients.Namespace))

	// 5. Init SSE broker + start watcher
	broker := events.NewBroker()
	stopCh := make(chan struct{})
	events.StartWatcher(clients, broker, cfg.Kubernetes.Namespace, stopCh, logger)
	logger.Info("event watcher started")

	// 6. Init Gin
	gin.SetMode(cfg.Server.Mode)
	r := gin.New()
	r.Use(middleware.Logger(logger))
	r.Use(middleware.Recovery(logger))
	r.Use(middleware.Audit(database, logger))

	// 7. Swagger UI
	r.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))

	// 8. Register domain handlers
	v1 := r.Group("/api/v1")

	compute.NewHandler(clients, database, logger).RegisterRoutes(v1.Group("/compute"))
	network.NewHandler(clients, database, logger).RegisterRoutes(v1.Group("/network"))
	storage.NewHandler(clients, database, logger).RegisterRoutes(v1.Group("/storage"))
	lifecycle.NewHandler(clients, database, logger).RegisterRoutes(v1.Group("/lifecycle"))
	admin.NewHandler(clients, database, logger).RegisterRoutes(v1.Group("/admin"))
	events.NewHandler(broker, logger).RegisterRoutes(v1.Group("/events"))
	distros.NewHandler(logger).RegisterRoutes(v1.Group("/catalog"))

	// 9. SSH keys routes (rqlite-backed)
	registerSSHKeyRoutes(v1.Group("/ssh-keys"), database, logger)

	// 10. Audit log routes
	registerAuditRoutes(v1.Group("/audit"), database, logger)

	// 11. Graceful shutdown
	addr := fmt.Sprintf(":%d", cfg.Server.Port)
	logger.Info("starting server", zap.String("addr", addr))

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		if err := r.Run(addr); err != nil {
			logger.Fatal("server error", zap.Error(err))
		}
	}()

	<-quit
	close(stopCh)
	logger.Info("server shutting down")
}

func initLogger(level string) *zap.Logger {
	lvl := zap.InfoLevel
	switch level {
	case "debug":
		lvl = zap.DebugLevel
	case "warn":
		lvl = zap.WarnLevel
	case "error":
		lvl = zap.ErrorLevel
	}

	cfg := zap.NewProductionConfig()
	cfg.Level = zap.NewAtomicLevelAt(lvl)
	cfg.EncoderConfig.TimeKey = "time"
	cfg.EncoderConfig.EncodeTime = zapcore.ISO8601TimeEncoder

	logger, _ := cfg.Build()
	return logger
}
