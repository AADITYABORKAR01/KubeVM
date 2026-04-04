package events

import (
	"context"
	"time"

	"github.com/mayankgongal/industrial-project/internal/k8s"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/runtime"
	"k8s.io/apimachinery/pkg/watch"
	"k8s.io/client-go/tools/cache"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// StartWatcher starts a Kubernetes informer that publishes VM state changes to the broker.
func StartWatcher(clients *k8s.Clients, broker *Broker, namespace string, stopCh <-chan struct{}) {
	lw := &cache.ListWatch{
		ListFunc: func(opts metav1.ListOptions) (runtime.Object, error) {
			return clients.KubeVirt.VirtualMachine(namespace).List(context.Background(), opts)
		},
		WatchFunc: func(opts metav1.ListOptions) (watch.Interface, error) {
			return clients.KubeVirt.VirtualMachine(namespace).Watch(context.Background(), opts)
		},
	}

	_, controller := cache.NewInformer(
		lw,
		&kubevirtv1.VirtualMachine{},
		30*time.Second,
		cache.ResourceEventHandlerFuncs{
			AddFunc: func(obj interface{}) {
				if vm, ok := obj.(*kubevirtv1.VirtualMachine); ok {
					broker.Publish(Event{
						Type:   "vm.created",
						VMName: vm.Name,
						Data:   vmStatus(vm),
					})
				}
			},
			UpdateFunc: func(_, newObj interface{}) {
				if vm, ok := newObj.(*kubevirtv1.VirtualMachine); ok {
					broker.Publish(Event{
						Type:   "vm.updated",
						VMName: vm.Name,
						Data:   vmStatus(vm),
					})
				}
			},
			DeleteFunc: func(obj interface{}) {
				if vm, ok := obj.(*kubevirtv1.VirtualMachine); ok {
					broker.Publish(Event{
						Type:   "vm.deleted",
						VMName: vm.Name,
						Data:   nil,
					})
				}
			},
		},
	)

	go controller.Run(stopCh)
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
