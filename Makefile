# Load environment variables from .env file
ifneq (,$(wildcard .env))
    include .env
    export
endif

# Variables
BINARY_NAME=api
BUILD_DIR=bin
MAIN_PATH=cmd/api/main.go

## Development
dev: dev-backend dev-frontend

dev-backend:
	go run $(MAIN_PATH)

dev-frontend:
	npm run --prefix frontend dev

## Frontend
frontend:
	npm run --prefix frontend build
	npm run --prefix frontend start

## Backend Build & Run
build:
	@echo "Building backend..."
	@mkdir -p $(BUILD_DIR)
	go build -o $(BUILD_DIR)/$(BINARY_NAME) $(MAIN_PATH)
	@echo "Build complete: $(BUILD_DIR)/$(BINARY_NAME)"

run: build
	@echo "Running backend..."
	./$(BUILD_DIR)/$(BINARY_NAME)

## Testing
test:
	@echo "Running tests..."
	go test -v -race -coverprofile=coverage.out ./...
	@echo "Coverage report:"
	go tool cover -func=coverage.out

test-verbose:
	go test -v -race -coverprofile=coverage.out -covermode=atomic ./...

## Linting
lint:
	@echo "Running linter..."
	golangci-lint run --timeout=5m

## Database
sqlc:
	sqlc generate

migrate-up:
	migrate -path db/migration -database "$(DATABASE_URL)" -verbose up

migrate-down:
	migrate -path db/migration -database "$(DATABASE_URL)" -verbose down

## Cleanup
clean:
	@echo "Cleaning up..."
	rm -rf $(BUILD_DIR)
	rm -f coverage.out
	@echo "Clean complete"

.PHONY: dev dev-backend dev-frontend frontend build run test test-verbose lint sqlc migrate-up migrate-down clean