package events

import (
	"context"
	"time"

	"github.com/mayankgongal/industrial-project/internal/k8s"
	"go.uber.org/zap"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// StartWatcher starts a polling loop that publishes VM state changes to the broker.
// It polls the KubeVirt API every 30 seconds and emits events for added, updated, and deleted VMs.
func StartWatcher(clients *k8s.Clients, broker *Broker, namespace string, stopCh <-chan struct{}, logger *zap.Logger) {
	go func() {
		prevState := make(map[string]*kubevirtv1.VirtualMachine)

		for {
			select {
			case <-stopCh:
				return
			default:
			}

			opts := &metav1.ListOptions{}
			list, err := clients.KubeVirt.VirtualMachine(namespace).List(context.Background(), opts)
			if err != nil {
				if logger != nil {
					logger.Error("failed to list VMs for event watcher", zap.Error(err))
				}
			} else {
				currentState := make(map[string]*kubevirtv1.VirtualMachine, len(list.Items))
				for i := range list.Items {
					vm := &list.Items[i]
					currentState[vm.Name] = vm

					prev, existed := prevState[vm.Name]
					if !existed {
						broker.Publish(Event{
							Type:   "vm.created",
							VMName: vm.Name,
							Data:   vmStatus(vm),
						})
					} else if prev.ResourceVersion != vm.ResourceVersion {
						broker.Publish(Event{
							Type:   "vm.updated",
							VMName: vm.Name,
							Data:   vmStatus(vm),
						})
					}
				}

				for name, vm := range prevState {
					if _, found := currentState[name]; !found {
						broker.Publish(Event{
							Type:   "vm.deleted",
							VMName: name,
							Data:   nil,
						})
						_ = vm
					}
				}

				prevState = currentState
			}

			select {
			case <-stopCh:
				return
			case <-time.After(30 * time.Second):
			}
		}
	}()
}

// vmStatus extracts a minimal status summary from a VirtualMachine.
func vmStatus(vm *kubevirtv1.VirtualMachine) map[string]interface{} {
	status := map[string]interface{}{
		"name":      vm.Name,
		"namespace": vm.Namespace,
		"ready":     vm.Status.Ready,
	}
	if vm.Status.PrintableStatus != "" {
		status["printableStatus"] = string(vm.Status.PrintableStatus)
	}
	return status
}
