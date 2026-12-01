import os
from contextlib import asynccontextmanager


@asynccontextmanager
async def mongo_context():
    mongo_url = os.getenv("MONGODB_URI")
    if not mongo_url:
        yield None
        return

    try:
        from motor.motor_asyncio import AsyncIOMotorClient

        client = AsyncIOMotorClient(mongo_url)
        yield client
        client.close()
    except Exception:
        yield None
