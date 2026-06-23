from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .data_loader import RoleRepository, get_repository
from .models import (
    RecommendationResponse,
    RoleDetail,
    RoleSummary,
    SelfAssessmentRecommendationResponse,
    SelfAssessmentRequest,
)

app = FastAPI(
    title="SkillsFuture Role Pivot API",
    description="Find adjacent roles by shared SkillsFuture skills.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health(repo: RoleRepository = Depends(get_repository)) -> dict[str, int | str]:
    return {"status": "ok", "roles": len(repo.search_roles(limit=10_000))}

@app.get("/api/roles", response_model=list[RoleSummary])
def search_roles(
    query: str = "",
    limit: int = Query(default=25, ge=1, le=100),
    repo: RoleRepository = Depends(get_repository),
) -> list[RoleSummary]:
    return repo.search_roles(query=query, limit=limit)


@app.get("/api/roles/{role_id}", response_model=RoleDetail)
def get_role(
    role_id: str,
    repo: RoleRepository = Depends(get_repository),
) -> RoleDetail:
    role = repo.get_role(role_id)
    if role is None:
        raise HTTPException(status_code=404, detail="Role not found")
    return role


@app.get("/api/recommendations", response_model=RecommendationResponse)
def get_recommendations(
    role_id: str,
    limit: int = Query(default=8, ge=1, le=25),
    repo: RoleRepository = Depends(get_repository),
) -> RecommendationResponse:
    response = repo.recommendations(role_id=role_id, limit=limit)
    if response is None:
        raise HTTPException(status_code=404, detail="Role not found")
    return response


@app.post("/api/self-assessment/recommendations", response_model=SelfAssessmentRecommendationResponse)
def get_self_assessment_recommendations(
    assessment: SelfAssessmentRequest,
    limit: int = Query(default=8, ge=1, le=25),
    repo: RoleRepository = Depends(get_repository),
) -> SelfAssessmentRecommendationResponse:
    response = repo.self_assessment_recommendations(
        source_role_id=assessment.source_role_id,
        confirmed_skills=assessment.confirmed_skills,
        custom_skills=assessment.custom_skills,
        limit=limit,
    )
    if response is None:
        raise HTTPException(status_code=404, detail="Role not found")
    return response
