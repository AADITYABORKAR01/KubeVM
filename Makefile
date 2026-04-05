.PHONY: run build swagger docker deploy test

run:
	go run ./cmd/server/...

build:
	go build -o bin/server ./cmd/server/...

swagger:
	swag init -g cmd/server/main.go -o api/docs

test:
	go test ./...

docker:
	docker build -t industrial-backend:latest .

deploy:
	kubectl apply -f deployments/
