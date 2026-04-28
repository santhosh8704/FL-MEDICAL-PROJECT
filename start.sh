#!/bin/bash
# ============================================================
# FL Medical Diagnosis System — One-Click Startup Script
# Usage: bash start.sh
# ============================================================

echo ""
echo "🏥 FL Medical Diagnosis System"
echo "================================"
echo ""

# ── Backend ──────────────────────────────────────────────────
echo "📦 Installing Python packages..."
cd backend
pip install -r requirements.txt -q
echo "✅ Python packages ready"
echo ""

echo "🐍 Starting FastAPI backend on port 8000..."
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
echo "✅ Backend started (PID: $BACKEND_PID)"
echo ""

# ── Frontend ─────────────────────────────────────────────────
cd ../frontend
echo "📦 Installing Node packages (first run takes 2-3 mins)..."
npm install --silent
echo "✅ Node packages ready"
echo ""

echo "⚛️  Starting React frontend on port 3000..."
echo ""
echo "============================================"
echo "  🌐 Frontend:  http://localhost:3000"
echo "  🔌 Backend:   http://localhost:8000"
echo "  📚 API Docs:  http://localhost:8000/docs"
echo ""
echo "  🔑 Login:  admin / admin123"
echo "============================================"
echo ""
npm start

# Cleanup on exit
trap "kill $BACKEND_PID 2>/dev/null" EXIT
