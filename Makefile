.PHONY: run build swagger podman podman-frontend push push-frontend deploy deploy-all test

REGISTRY := docker.io/mayankgongal

run:
	go run ./cmd/server/...

build:
	go build -o bin/server ./cmd/server/...

swagger:
	swag init -g cmd/server/main.go -o api/docs

test:
	go test ./...

podman:
	podman build -t $(REGISTRY)/industrial-backend:latest .

podman-frontend:
	podman build -t $(REGISTRY)/industrial-frontend:latest frontend/

push:
	podman push $(REGISTRY)/industrial-backend:latest

push-frontend:
	podman push $(REGISTRY)/industrial-frontend:latest

deploy:
	kubectl apply -f deployments/deployment.yaml -f deployments/service.yaml -f deployments/rbac.yaml

deploy-all:
	kubectl apply -f deployments/
