.PHONY: run build swagger podman podman-frontend deploy deploy-all test

run:
	go run ./cmd/server/...

build:
	go build -o bin/server ./cmd/server/...

swagger:
	swag init -g cmd/server/main.go -o api/docs

test:
	go test ./...

podman:
	podman build -t industrial-backend:latest .

podman-frontend:
	podman build -t industrial-frontend:latest frontend/

deploy:
	kubectl apply -f deployments/deployment.yaml -f deployments/service.yaml -f deployments/rbac.yaml

deploy-all:
	kubectl apply -f deployments/
