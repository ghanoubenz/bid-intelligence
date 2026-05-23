"""Tests for the health check endpoint."""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_returns_200(client: AsyncClient) -> None:
    """GET /api/v1/health returns 200 with status ok."""
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"


@pytest.mark.asyncio
async def test_health_includes_environment(client: AsyncClient) -> None:
    """GET /api/v1/health includes the environment field."""
    response = await client.get("/api/v1/health")
    body = response.json()
    assert "environment" in body
