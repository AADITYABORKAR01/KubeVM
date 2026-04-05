# Deployment Guide

This guide covers building, pushing, and deploying the Industrial Cloud Backend to a Kubernetes cluster with KubeVirt already configured.

---

## Prerequisites

| Tool | Purpose |
|------|---------|
| `docker` | Build and push the container image |
| `kubectl` | Apply manifests and manage the cluster |
| A container registry | Store the built image (Docker Hub, GHCR, private registry) |
| KubeVirt installed on cluster | VM operations via CRDs |

Verify your cluster connection before starting:

```bash
kubectl cluster-info
kubectl get kubevirt -n kubevirt
```

---

## Step 1 — Build the Image

From the project root:

```bash
docker build -t <YOUR_REGISTRY>/industrial-backend:latest .
```

Examples:
```bash
# Docker Hub
docker build -t johnsmith/industrial-backend:latest .

# GitHub Container Registry
docker build -t ghcr.io/johnsmith/industrial-backend:latest .

# Private registry
docker build -t registry.example.com/industrial-backend:latest .
```

To tag a specific version instead of `latest`:
```bash
docker build -t <YOUR_REGISTRY>/industrial-backend:v1.0.0 .
```

---

## Step 2 — Push the Image

```bash
docker push <YOUR_REGISTRY>/industrial-backend:latest
```

If you are not logged in to your registry yet:
```bash
# Docker Hub
docker login

# GitHub Container Registry
echo <GITHUB_PAT> | docker login ghcr.io -u <USERNAME> --password-stdin

# Private registry
docker login registry.example.com
```

---

## Step 3 — Update the Deployment Manifest

Edit `deployments/deployment.yaml` and replace the image placeholder with your actual image:

```yaml
# deployments/deployment.yaml  — find this line and update it
image: <YOUR_REGISTRY>/industrial-backend:latest
```

If your registry is private, also add an `imagePullSecret`. First create the secret:

```bash
kubectl create secret docker-registry regcred \
  --docker-server=<YOUR_REGISTRY> \
  --docker-username=<USERNAME> \
  --docker-password=<PASSWORD>
```

Then reference it in `deployments/deployment.yaml` under the pod spec:

```yaml
spec:
  serviceAccountName: industrial-backend
  imagePullSecrets:
    - name: regcred
  containers:
    ...
```

---

## Step 4 — Configure the Namespace (Optional)

By default everything deploys to the `default` namespace and manages VMs there too.

To use a different namespace, update the `K8S_NAMESPACE` env var in `deployments/deployment.yaml`:

```yaml
- name: K8S_NAMESPACE
  value: "my-namespace"      # change this
```

And update the `namespace:` field in `deployments/rbac.yaml` under the `ServiceAccount` and `ClusterRoleBinding`.

---

## Step 5 — Deploy

Apply the manifests in order:

```bash
# 1. RBAC — ServiceAccount + ClusterRole + ClusterRoleBinding
kubectl apply -f deployments/rbac.yaml

# 2. Deployment (backend + rqlite sidecar)
kubectl apply -f deployments/deployment.yaml

# 3. Service (ClusterIP on port 80 → 8080)
kubectl apply -f deployments/service.yaml
```

---

## Step 6 — Verify

Check the pod comes up healthy:

```bash
kubectl get pods -l app=industrial-backend
```

Expected output:
```
NAME                                   READY   STATUS    RESTARTS   AGE
industrial-backend-7d6f9b8c4-xk2pq    2/2     Running   0          30s
```

`2/2` means both the backend container and the rqlite sidecar are running.

Check logs from each container:

```bash
# Backend logs
kubectl logs -l app=industrial-backend -c backend -f

# rqlite sidecar logs
kubectl logs -l app=industrial-backend -c rqlite -f
```

Hit the health endpoint:

```bash
kubectl port-forward svc/industrial-backend 8080:80

curl http://localhost:8080/api/v1/admin/health
```

Expected response:
```json
{
  "status": "ok",
  "kubernetes": "connected",
  "kubevirt": "deployed",
  "rqlite": "connected",
  "version": "v1.2.0"
}
```

---

## Step 7 — Access the API

### Port-forward (simplest, for testing)

```bash
kubectl port-forward svc/industrial-backend 8080:80
```

The API is now available at `http://localhost:8080`. Keep this terminal open while you work.

### Ingress (for persistent access)

If your cluster has an ingress controller (nginx, traefik, etc.), create an ingress:

```bash
kubectl apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: industrial-backend
  namespace: default
spec:
  rules:
    - host: api.your-cluster.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: industrial-backend
                port:
                  number: 80
EOF
```

### NodePort (for bare-metal / no ingress)

Change the service type in `deployments/service.yaml` to `NodePort`:

```yaml
spec:
  type: NodePort
  ports:
    - port: 80
      targetPort: 8080
      nodePort: 30080   # accessible on every node at :30080
```

Then reapply:
```bash
kubectl apply -f deployments/service.yaml
curl http://<NODE_IP>:30080/api/v1/admin/health
```

---

## Using the API

### Swagger UI

Open in your browser after port-forwarding:
```
http://localhost:8080/swagger/index.html
```

All 125 endpoints are documented and executable from the UI.

### Quick start — Create and boot a VM

```bash
BASE=http://localhost:8080/api/v1

# See available distros
curl $BASE/catalog/distros | jq .

# Create a VM
curl -X POST $BASE/compute/vms \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-vm",
    "distro": "ubuntu",
    "version": "24.04",
    "cpuCores": 2,
    "memoryMb": 2048,
    "diskGb": 20
  }'

# Start it
curl -X POST $BASE/lifecycle/vms/my-vm/start

# Check status
curl $BASE/compute/vms/my-vm | jq .status

# Watch live events (SSE — blocks until you Ctrl+C)
curl -N $BASE/events/vms/my-vm
```

### SSH key injection

```bash
# Add your public key
curl -X POST $BASE/ssh-keys \
  -H "Content-Type: application/json" \
  -d '{"name": "my-key", "publicKey": "ssh-ed25519 AAAA..."}'

# Note the returned id, then create a VM with it
curl -X POST $BASE/compute/vms \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-vm",
    "distro": "ubuntu",
    "version": "24.04",
    "cpuCores": 2,
    "memoryMb": 2048,
    "diskGb": 20,
    "sshKeyId": "<id-from-above>"
  }'
```

### Common operations

```bash
# Stop a VM
curl -X POST $BASE/lifecycle/vms/my-vm/stop

# Restart
curl -X POST $BASE/lifecycle/vms/my-vm/restart

# Pause / Resume
curl -X POST $BASE/lifecycle/vms/my-vm/pause
curl -X POST $BASE/lifecycle/vms/my-vm/resume

# Snapshot
curl -X POST $BASE/storage/vms/my-vm/snapshots \
  -H "Content-Type: application/json" \
  -d '{"name": "before-update"}'

# Restore snapshot
curl -X POST $BASE/storage/vms/my-vm/snapshots/before-update/restore

# Live migrate to another node
curl -X POST $BASE/compute/vms/my-vm/migration

# Delete
curl -X DELETE $BASE/compute/vms/my-vm
```

---

## Updating the Backend

To deploy a new version:

```bash
# 1. Rebuild and push
docker build -t <YOUR_REGISTRY>/industrial-backend:v1.0.1 .
docker push <YOUR_REGISTRY>/industrial-backend:v1.0.1

# 2. Update the image in the deployment
kubectl set image deployment/industrial-backend \
  backend=<YOUR_REGISTRY>/industrial-backend:v1.0.1

# 3. Watch the rollout
kubectl rollout status deployment/industrial-backend
```

To roll back if something goes wrong:

```bash
kubectl rollout undo deployment/industrial-backend
```

---

## Teardown

Remove everything the backend created:

```bash
kubectl delete -f deployments/service.yaml
kubectl delete -f deployments/deployment.yaml
kubectl delete -f deployments/rbac.yaml
```

This does **not** delete any VMs or volumes that were created through the API — those are independent KubeVirt and CDI resources. To clean those up:

```bash
kubectl delete virtualmachines --all
kubectl delete datavolumes --all
```

---

## Troubleshooting

### Pod stuck in `Pending`

```bash
kubectl describe pod -l app=industrial-backend
```

Common causes:
- Image pull failure — check the image name and registry credentials
- Insufficient resources — check node capacity with `kubectl describe nodes`

### Backend container `CrashLoopBackOff`

```bash
kubectl logs -l app=industrial-backend -c backend --previous
```

Common causes:
- Cannot reach the Kubernetes API — RBAC not applied yet (`kubectl apply -f deployments/rbac.yaml`)
- KubeVirt not installed or in a different namespace than `kubevirt`

### `2/2 Running` but health returns unhealthy

```bash
# Check if rqlite is listening
kubectl exec -it <POD_NAME> -c backend -- wget -qO- http://localhost:4001/status
```

If rqlite isn't responding, check its logs:
```bash
kubectl logs <POD_NAME> -c rqlite
```

### Permission denied errors (403 from k8s)

The RBAC role may not cover the resource you're calling. Check:
```bash
kubectl auth can-i create virtualmachines --as=system:serviceaccount:default:industrial-backend
```

If it returns `no`, re-apply the RBAC manifest:
```bash
kubectl apply -f deployments/rbac.yaml
```
