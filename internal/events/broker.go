package events

import (
	"sync"
)

// Event represents a state change event broadcast to SSE subscribers.
type Event struct {
	Type   string      `json:"type"`   // e.g. "vm.updated", "vm.created", "vm.deleted"
	VMName string      `json:"vmName"`
	Data   interface{} `json:"data"`
}

// Broker is a fan-out pub/sub broker for SSE events.
type Broker struct {
	subscribers map[string][]chan Event
	mu          sync.RWMutex
}

// NewBroker creates a new Broker.
func NewBroker() *Broker {
	return &Broker{
		subscribers: make(map[string][]chan Event),
	}
}

// Subscribe registers a channel to receive events for vmName.
// Use "*" to receive all events.
func (b *Broker) Subscribe(vmName string) chan Event {
	ch := make(chan Event, 16)
	b.mu.Lock()
	b.subscribers[vmName] = append(b.subscribers[vmName], ch)
	b.mu.Unlock()
	return ch
}

// Unsubscribe removes a channel from the subscriber list.
func (b *Broker) Unsubscribe(vmName string, ch chan Event) {
	b.mu.Lock()
	defer b.mu.Unlock()

	subs := b.subscribers[vmName]
	newSubs := make([]chan Event, 0, len(subs))
	for _, s := range subs {
		if s != ch {
			newSubs = append(newSubs, s)
		}
	}
	b.subscribers[vmName] = newSubs
	close(ch)
}

// Publish sends an event to all subscribers of vmName and all "*" subscribers.
func (b *Broker) Publish(event Event) {
	b.mu.RLock()
	named := b.subscribers[event.VMName]
	all := b.subscribers["*"]
	targets := make([]chan Event, 0, len(named)+len(all))
	targets = append(targets, named...)
	targets = append(targets, all...)
	b.mu.RUnlock()

	for _, ch := range targets {
		select {
		case ch <- event:
		default:
			// Drop event if subscriber is slow — non-blocking
		}
	}
}
