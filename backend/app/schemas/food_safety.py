from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.food_quality_report import FoodIssueType, FoodReportStatus
from app.models.food_safety_check import FoodSafetyResult


class FoodSafetyCheckCreate(BaseModel):
    food_listing_id: int = Field(gt=0)
    result: FoodSafetyResult
    inspection_notes: str | None = Field(default=None, max_length=2000)
    evidence_url: str | None = Field(default=None, max_length=1000)


class FoodSafetyCheckResponse(BaseModel):
    id: int
    food_listing_id: int
    inspector_id: int
    result: FoodSafetyResult
    inspection_notes: str | None
    evidence_url: str | None
    checked_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FoodQualityReportCreate(BaseModel):
    food_listing_id: int = Field(gt=0)
    handover_id: int | None = Field(default=None, gt=0)
    issue_type: FoodIssueType
    description: str = Field(min_length=5, max_length=3000)
    evidence_url: str | None = Field(default=None, max_length=1000)


class FoodQualityReportResolve(BaseModel):
    status: FoodReportStatus
    resolution_notes: str | None = Field(default=None, max_length=2000)


class FoodQualityReportResponse(BaseModel):
    id: int
    food_listing_id: int
    handover_id: int | None
    reported_by_id: int
    issue_type: FoodIssueType
    description: str
    evidence_url: str | None
    status: FoodReportStatus
    reviewed_by_id: int | None
    resolution_notes: str | None
    resolved_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

