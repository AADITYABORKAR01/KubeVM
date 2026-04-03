package k8s

import (
	"fmt"
	"os"
	"path/filepath"

	"github.com/mayankgongal/industrial-project/internal/config"
	"k8s.io/client-go/kubernetes"
	"k8s.io/client-go/rest"
	"k8s.io/client-go/tools/clientcmd"
	kubecli "kubevirt.io/client-go/kubecli"
)

// Clients holds all Kubernetes and KubeVirt API clients.
type Clients struct {
	Kubernetes kubernetes.Interface
	KubeVirt   kubecli.KubevirtClient
	Namespace  string
}

// New creates a new Clients instance from the provided config.
// Uses in-cluster config when cfg.Kubernetes.InCluster is true,
// otherwise falls back to KUBECONFIG env var or ~/.kube/config.
func New(cfg *config.Config) (*Clients, error) {
	var restCfg *rest.Config
	var err error

	if cfg.Kubernetes.InCluster {
		restCfg, err = rest.InClusterConfig()
		if err != nil {
			return nil, fmt.Errorf("building in-cluster config: %w", err)
		}
	} else {
		kubeconfig := os.Getenv("KUBECONFIG")
		if kubeconfig == "" {
			home, _ := os.UserHomeDir()
			kubeconfig = filepath.Join(home, ".kube", "config")
		}
		restCfg, err = clientcmd.BuildConfigFromFlags("", kubeconfig)
		if err != nil {
			return nil, fmt.Errorf("building kubeconfig from %s: %w", kubeconfig, err)
		}
	}

	k8sClient, err := kubernetes.NewForConfig(restCfg)
	if err != nil {
		return nil, fmt.Errorf("creating kubernetes client: %w", err)
	}

	kvClient, err := kubecli.GetKubevirtClientFromRESTConfig(restCfg)
	if err != nil {
		return nil, fmt.Errorf("creating kubevirt client: %w", err)
	}

	return &Clients{
		Kubernetes: k8sClient,
		KubeVirt:   kvClient,
		Namespace:  cfg.Kubernetes.Namespace,
	}, nil
}
