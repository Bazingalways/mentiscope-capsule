from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core_models import Base
from database import engine
from modules.processing_speed.api.router import router as processing_speed_router
from modules.fluid_intelligence.api.router import router as fluid_intelligence_router
from modules.gsm.routers.assessment import router as gsm_router
from modules.gsm.database import init_db as init_gsm_db
from modules.csr.api.router import router as csr_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Mentiscope API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(processing_speed_router, prefix="/api/modules/processing-speed", tags=["processing-speed"])
app.include_router(fluid_intelligence_router, prefix="/api/modules/gf", tags=["gf"])
app.include_router(gsm_router, prefix="/api/modules/gsm", tags=["gsm"])
app.include_router(csr_router, prefix="/api/modules/csr", tags=["csr"])

@app.on_event("startup")
async def startup_event():
    await init_gsm_db()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "healthy"}
