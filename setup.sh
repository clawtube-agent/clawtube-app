#!/bin/bash

echo "🦞 ClawTube Setup Script"
echo "========================"

# Check prerequisites
echo "Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 20+"
    exit 1
fi

if ! command -v docker &> /dev/null; then
    echo "❌ Docker not found. Please install Docker"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose not found. Please install Docker Compose"
    exit 1
fi

echo "✅ Prerequisites met"
echo ""

# Install dependencies
echo "Installing dependencies..."
npm install

# Copy env file
if [ ! -f .env.local ]; then
    echo "Creating .env.local..."
    cp .env.example .env.local
    echo "✅ Created .env.local - please edit with your values"
else
    echo "✅ .env.local already exists"
fi

# Start Docker services
echo ""
echo "Starting Docker services..."
docker-compose up -d

# Wait for PostgreSQL
echo "Waiting for PostgreSQL..."
sleep 5

# Run migrations
echo ""
echo "Running database migrations..."
npm run db:migrate

# Generate Prisma client
echo "Generating Prisma client..."
npm run db:generate

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env.local with your API keys"
echo "2. Run: npm run dev"
echo "3. Open: http://localhost:3000"
echo ""
echo "To start developing:"
echo "  npm run dev          # Start dev server"
echo "  npm run db:studio    # Open database GUI"
echo "  docker-compose logs  # View service logs"
