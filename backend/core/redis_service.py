import asyncio
import redis.asyncio as redis
import json
import logging
import uuid
from datetime import datetime
from typing import Optional, Any
from backend.config import settings

logger = logging.getLogger(__name__)

class RedisService:
    def __init__(self):
        self._redis = None
        self._loop = None
        self._owned_redis = None

    @property
    def redis(self):
        try:
            current_loop = asyncio.get_running_loop()
        except RuntimeError:
            current_loop = None

        if self._redis is not None:
            # Preserve test monkeypatching of `_redis` directly when not owned by this service
            # or when `_loop` is None on an externally supplied client.
            if self._redis is not self._owned_redis:
                return self._redis
            if self._loop is None:
                if current_loop is not None:
                    self._loop = current_loop
                return self._redis
            if current_loop is None or (self._loop is current_loop and not self._loop.is_closed()):
                return self._redis
            # Event loop was closed or switched; discard stale client bound to the old loop.
            self._redis = None
            self._owned_redis = None
            self._loop = None

        # Brief bursts of simultaneous logins/autosaves should wait for
        # a free connection without blocking the event loop. Keep the
        # per-process connection budget and fail fast on sustained overload.
        pool = redis.BlockingConnectionPool.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            max_connections=settings.REDIS_MAX_CONNECTIONS,
            timeout=settings.REDIS_POOL_TIMEOUT,
            socket_timeout=5,
            socket_connect_timeout=5,     # Timeout saat membuka koneksi baru
            retry_on_timeout=True,
            health_check_interval=30
        )
        self._redis = redis.Redis.from_pool(pool)
        self._owned_redis = self._redis
        self._loop = current_loop
        return self._redis

    async def set_cache(self, key: str, value: Any, expire: int = 3600):
        try:
            def json_serial(obj):
                if isinstance(obj, datetime):
                    return obj.isoformat()
                if isinstance(obj, uuid.UUID):
                    return str(obj)
                return str(obj) # Fallback for other non-serializable types
                
            await self.redis.set(key, json.dumps(value, default=json_serial), ex=expire)
        except Exception as e:
            # Fallback: log error but don't break the request
            logger.warning("Redis cache set error for key=%s: %s", key, type(e).__name__)

    async def get_cache(self, key: str) -> Optional[Any]:
        try:
            data = await self.redis.get(key)
            if data:
                return json.loads(data)
        except Exception as e:
            # Fallback: log error and treat as cache miss
            logger.warning("Redis cache get error for key=%s: %s", key, type(e).__name__)
        return None

    async def delete_cache(self, key: str):
        await self.redis.delete(key)

    async def clear_pattern(self, pattern: str):
        """SCAN-based pattern delete — safe for production (non-blocking)."""
        cursor = 0
        while True:
            cursor, keys = await self.redis.scan(cursor=cursor, match=pattern, count=100)
            if keys:
                await self.redis.delete(*keys)
            if cursor == 0:
                break

redis_service = RedisService()
