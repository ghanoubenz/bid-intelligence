"""Simple background task runner using asyncio.

Replaces Celery for Phase 1 (single-user, local machine).
Extraction tasks run as asyncio tasks within the FastAPI process.
"""

import asyncio
from collections.abc import Callable, Coroutine
from typing import Any

import structlog

logger = structlog.get_logger()

_running_tasks: dict[str, asyncio.Task[Any]] = {}


async def run_in_background(
    task_id: str,
    coro_func: Callable[..., Coroutine[Any, Any, Any]],
    *args: Any,
    **kwargs: Any,
) -> str:
    """Schedule an async function to run in the background.

    Returns the task_id for status polling.
    """

    async def _wrapper() -> Any:
        try:
            result = await coro_func(*args, **kwargs)
            logger.info("background_task_completed", task_id=task_id)
            return result
        except Exception:
            logger.exception("background_task_failed", task_id=task_id)
            raise
        finally:
            _running_tasks.pop(task_id, None)

    task = asyncio.create_task(_wrapper())
    _running_tasks[task_id] = task
    logger.info("background_task_started", task_id=task_id)
    return task_id


def get_task_status(task_id: str) -> str:
    """Check if a background task is still running."""
    task = _running_tasks.get(task_id)
    if task is None:
        return "completed_or_unknown"
    if task.done():
        return "failed" if task.exception() else "completed"
    return "running"
