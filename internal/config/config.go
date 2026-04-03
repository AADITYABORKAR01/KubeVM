package config

import (
	"errors"

	"github.com/spf13/viper"
)

type Config struct {
	Server     ServerConfig
	Kubernetes KubernetesConfig
	Rqlite     RqliteConfig
	Log        LogConfig
}

type ServerConfig struct {
	Port int
	Mode string
}

type KubernetesConfig struct {
	Namespace string
	InCluster bool
}

type RqliteConfig struct {
	Addr    string
	Timeout int
}

type LogConfig struct {
	Level string
}

func Load() (*Config, error) {
	viper.SetConfigFile("configs/config.yaml")
	viper.SetConfigType("yaml")

	_ = viper.BindEnv("server.port", "SERVER_PORT")
	_ = viper.BindEnv("kubernetes.namespace", "K8S_NAMESPACE")
	_ = viper.BindEnv("kubernetes.incluster", "K8S_IN_CLUSTER")
	_ = viper.BindEnv("rqlite.addr", "RQLITE_ADDR")
	_ = viper.BindEnv("log.level", "LOG_LEVEL")

	if err := viper.ReadInConfig(); err != nil {
		var notFound viper.ConfigFileNotFoundError
		if !errors.As(err, &notFound) {
			// Also handle the case where the file simply doesn't exist on disk
			// (os.PathError is not a ConfigFileNotFoundError in all viper versions)
			_ = err // gracefully ignore file-not-found errors
		}
	}

	var cfg Config
	if err := viper.Unmarshal(&cfg); err != nil {
		return nil, err
	}

	return &cfg, nil
}
