# KubeVM — Virtual Machine Management Platform

> A full-stack cloud platform for creating, managing, and monitoring virtual machines on top of Kubernetes — powered by KubeVirt.

---

## What is KubeVM?

KubeVM is a self-hosted virtual machine management platform that runs inside a Kubernetes cluster. It gives you a clean web dashboard and a powerful REST API to spin up, configure, and control virtual machines — without having to write a single line of Kubernetes YAML.

Think of it as a lightweight, open-source alternative to cloud VM consoles (like AWS EC2 or Google Compute Engine), but running entirely on infrastructure you control.

---

## ✨ Features at a Glance

### 🖥️ Virtual Machine Management
- **Create VMs** — choose a Linux distro, pick CPU cores, memory, and disk size, and launch in seconds
- **VM Lifecycle** — start, stop, restart, pause, and resume VMs from the dashboard or API
- **Live Status** — see real-time VM state changes (Running, Stopped, Paused, etc.) via a live event stream
- **VM Details** — inspect hardware specs, network interfaces, attached volumes, and metadata for any VM
- **Delete VMs** — cleanly remove VMs and their associated resources

### 🔑 SSH Key Management
- Store your SSH public keys in the platform
- Inject a key automatically when creating a new VM — no manual cloud-init setup required
- Manage (add / delete) keys from the dedicated SSH Keys page

### 💾 Storage & Volumes
- Browse all **DataVolumes** (persistent disks) in your cluster
- **Snapshot** any VM at any point in time with a single click or API call
- **Restore** a VM from a previous snapshot
- **Clone** volumes and **export** VM data
- Hot-plug additional volumes to a running VM without rebooting

### 🌐 Networking
- Manage **network interfaces** and attach multiple networks to a VM
- DNS and network policy management
- Kubernetes **Service** creation for exposing VMs to other workloads

### 📊 Admin & Cluster Insights
- View all **cluster nodes** and their resource usage (CPU, memory, conditions)
- Check overall **cluster health** — Kubernetes connectivity, KubeVirt status, database connection
- Configure **KubeVirt feature gates** and cluster-wide **KSM** (Kernel Same-page Merging) settings
- Manage **migration policies** for live-migrating VMs between nodes

### 🗂️ Distro Catalog
- Browse a curated catalog of available Linux distributions and versions (e.g., Ubuntu 24.04, Fedora, etc.)
- Use catalog entries to quickly populate the VM creation form

### 📋 Audit Log
- Every action taken through the API is recorded with a timestamp, VM name, action type, and success/failure status
- Filter the audit log by VM name, action, or status
- Full pagination support

### 📡 Live Event Stream
- Real-time Server-Sent Events (SSE) push VM state changes to the dashboard without polling
- The event feed on the dashboard shows cluster-wide activity as it happens

### 📖 API Documentation
- Full **Swagger UI** available at `/swagger/index.html` — all 125+ endpoints are documented and can be tested directly in the browser

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Browser / Client                     │
│              React + TanStack Router / Query            │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP / SSE
┌───────────────────────▼─────────────────────────────────┐
│              Go REST API  (Gin framework)                │
│          /api/v1/compute  /lifecycle  /storage           │
│           /network  /ssh-keys  /events  /admin           │
└──────────┬──────────────────────┬───────────────────────┘
           │ Kubernetes API        │ rqlite (embedded SQL)
┌──────────▼──────────┐  ┌────────▼──────────────────────┐
│  Kubernetes Cluster │  │  rqlite sidecar container     │
│  + KubeVirt CRDs    │  │  (audit log, SSH keys, etc.)  │
└─────────────────────┘  └───────────────────────────────┘
```

The backend is a single Go binary deployed as a Kubernetes **Deployment** alongside an [rqlite](https://rqlite.io/) sidecar. The frontend is a static React SPA served by Nginx in the same container image (or separately). The Go backend talks to the Kubernetes API Server to manage KubeVirt `VirtualMachine` custom resources, while rqlite stores application data (audit logs, SSH keys).

---

## 🛠️ Tech Stack

### Backend
| Technology | Role |
|---|---|
| **Go 1.22** | Primary backend language |
| **Gin** | HTTP web framework and router |
| **KubeVirt** | Kubernetes extension that enables running VMs as pods |
| **client-go** | Official Go client for the Kubernetes API |
| **rqlite** | Lightweight distributed SQLite database (sidecar) |
| **Zap** | Structured, high-performance logging |
| **Viper** | Configuration management (YAML / env vars) |
| **Swagger / Swaggo** | Auto-generated API documentation |

### Frontend
| Technology | Role |
|---|---|
| **React 19** | UI component library |
| **TypeScript** | Type-safe JavaScript |
| **Vite** | Fast development server and bundler |
| **TanStack Router** | File-based, type-safe client-side routing |
| **TanStack Query** | Server state management and data fetching |
| **Tailwind CSS v4** | Utility-first CSS framework |
| **Radix UI** | Accessible, headless UI primitives (dialogs, dropdowns, etc.) |
| **React Hook Form + Zod** | Form handling with schema validation |
| **Zustand** | Lightweight global state (SSE event store) |
| **Lucide React** | Icon library |
| **Axios** | HTTP client |

### Infrastructure
| Technology | Role |
|---|---|
| **Kubernetes** | Container orchestration platform |
| **KubeVirt** | VM-in-pod operator (required cluster add-on) |
| **CDI (Containerized Data Importer)** | Handles DataVolume import / clone operations |
| **Docker** | Container image build |
| **Nginx** | Serves the frontend static assets inside the container |

---

## 🚀 Getting Started

### Prerequisites

| Tool | Purpose |
|---|---|
| A running Kubernetes cluster | Where everything runs |
| KubeVirt installed | Enables VM workloads — [install guide](https://kubevirt.io/user-guide/cluster_admin/installation/) |
| `kubectl` configured | Points to your cluster |
| Docker | To build the image |

### Quick Start (Port-Forward)

```bash
# 1. Apply RBAC, Deployment, and Service
kubectl apply -f deployments/rbac.yaml
kubectl apply -f deployments/deployment.yaml
kubectl apply -f deployments/service.yaml

# 2. Wait for the pod to be ready
kubectl get pods -l app=industrial-backend -w

# 3. Forward the port to your machine
kubectl port-forward svc/industrial-backend 8080:80

# 4. Open the dashboard
open http://localhost:8080

# 5. Or check the API health
curl http://localhost:8080/api/v1/admin/health
```

For a full deployment guide including image building, private registries, ingress configuration, and troubleshooting, see [DEPLOYMENT.md](./DEPLOYMENT.md).

---

## 📂 Project Structure

```
kubevm/
├── cmd/server/          # Application entry point (main.go)
├── internal/
│   ├── admin/           # Cluster nodes, health, feature gates, KSM, migration policies
│   ├── compute/         # VM CRUD, CPU/memory/GPU config, live migration
│   ├── distros/         # Distro catalog
│   ├── events/          # SSE broker — real-time VM event streaming
│   ├── k8s/             # Kubernetes client initialisation
│   ├── lifecycle/       # Start / stop / restart / pause / resume
│   ├── middleware/       # Request logging, CORS, error handling
│   ├── network/         # Network interfaces, DNS, services
│   ├── storage/         # DataVolumes, snapshots, clone, export, hot-plug
│   ├── config/          # App configuration (Viper)
│   └── db/              # rqlite client + schema migrations
├── api/docs/            # Swagger generated docs
├── configs/             # Default config.yaml
├── deployments/         # Kubernetes manifests (RBAC, Deployment, Service)
├── frontend/            # React SPA
│   └── src/
│       ├── routes/      # Page components (file-based routing)
│       ├── hooks/       # React Query hooks
│       ├── components/  # Shared UI components
│       ├── api/         # Typed API client (Axios)
│       ├── store/       # Zustand stores (SSE)
│       └── lib/         # Utilities, formatters, Zod schemas
├── Dockerfile           # Multi-stage build (Go backend + React frontend)
├── Makefile             # Common developer commands
├── DEPLOYMENT.md        # Step-by-step deployment guide
└── README.md            # This file
```

---

## 🔌 API Overview

The REST API lives at `/api/v1`. A few common examples:

```bash
BASE=http://localhost:8080/api/v1

# List all VMs
curl $BASE/compute/vms

# Create a VM
curl -X POST $BASE/compute/vms \
  -H "Content-Type: application/json" \
  -d '{"name":"my-vm","distro":"ubuntu","version":"24.04","cpuCores":2,"memoryMb":2048,"diskGb":20}'

# Start / stop / restart
curl -X POST $BASE/lifecycle/vms/my-vm/start
curl -X POST $BASE/lifecycle/vms/my-vm/stop
curl -X POST $BASE/lifecycle/vms/my-vm/restart

# Snapshot & restore
curl -X POST $BASE/storage/vms/my-vm/snapshots -d '{"name":"snap1"}'
curl -X POST $BASE/storage/vms/my-vm/snapshots/snap1/restore

# Live event stream (SSE)
curl -N $BASE/events/vms/my-vm
```

**Full interactive docs:** `http://localhost:8080/swagger/index.html`

---

## 🤝 Contributing

Contributions are welcome! If you have a feature request, bug report, or improvement idea, please open an issue.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes
4. Open a Pull Request

---

## 📄 License

This project is open source. See the repository for license details.
