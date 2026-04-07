FROM docker.io/library/golang:1.22-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o bin/server ./cmd/server/...

FROM docker.io/library/alpine:3.19
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /app/bin/server .
COPY --from=builder /app/configs ./configs
EXPOSE 8080
ENTRYPOINT ["./server"]
