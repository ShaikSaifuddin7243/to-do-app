from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase


class MongoDB:
    def __init__(self) -> None:
        self.client: AsyncIOMotorClient | None = None
        self.database: AsyncIOMotorDatabase | None = None

    def connect(self, uri: str, db_name: str) -> None:
        self.client = AsyncIOMotorClient(uri)
        self.database = self.client[db_name]

    def close(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
            self.database = None


mongo = MongoDB()
