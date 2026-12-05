from fastapi import FastAPI
from contextlib import asynccontextmanager
from database import create_db_and_tables
from sqlmodel import Session

from models import Player
from database import engine 

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()  # runs at startup
    yield                   # the server runs while we're "paused" here

app = FastAPI(lifespan=lifespan)

@app.get("/health")
def health():
     return {"status":"ok"}

@app.get("/profile/{player_id}")
def get_profile(player_id: int):
     with Session(engine) as session:
 
      player = session.get(Player, player_id)
      return player
