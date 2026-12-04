from multiprocessing import Value
from datetime import datetime
from pydantic import BaseModel, ConfigDict,Field,field_validator,model_validator
from app.models.food_listing import FoodCategory,DistributionMode, StorageType,FoodListingStatus

# --------------------------------------------------
# CREATE FOOD LISTING
# --------------------------------------------------
class FoodListingCreate(BaseModel):
    title:str=Field(min_length=3,max_length=100)
    description:str | None = Field( default=None, max_length=5000)
    category:FoodCategory
    quantity:int= Field(gt=0)
    quantity_unit: str = Field( default="servings",min_length=1,max_length=30)
    distribution_mode: DistributionMode = DistributionMode.BOTH
    pickup_address: str = Field(min_length=5,max_length=500)
    latitude: float = Field( ge=-90, le=90)
    longitude: float = Field(ge=-180,le=180,)
    prepared_at: datetime
    available_from: datetime
    available_until: datetime
    expires_at: datetime

    storage_type: StorageType = StorageType.AMBIENT

    allergen_info: list[str] = Field(default_factory=list,max_length=50)
    is_vegetarian: bool

    @field_validator("title","pickup_address","quantity_unit")
    @classmethod
    def strip_text(cls,value:str)->str:
        value=value.strip()
        if not value:
            raise ValueError("Field cannot be empty")
        return value

    @field_validator("prepared_at","available_from","available_until","expires_at",)
    @classmethod
    def validate_timezone(cls, value: datetime) -> datetime:

        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError(
                "Datetime must include timezone information"
            )

        return value
    @field_validator("allergen_info")
    @classmethod
    def normalize_allergens(cls,values: list[str],) -> list[str]:

        normalized = []

        for value in values:
            value = value.strip().upper()

            if value and value not in normalized:
                normalized.append(value)

        return normalized
    @model_validator(mode="after")
    def validate_availability(self):

        if self.prepared_at > self.available_from:
            raise ValueError(
                "Preparation time cannot be after availability starts"
            )

        if self.available_until <= self.available_from:
            raise ValueError(
                "Availability end must be after availability start"
            )

        if self.available_until > self.expires_at:
            raise ValueError(
                "Availability cannot extend beyond food expiry"
            )

        return self

# --------------------------------------------------
# UPDATE FOOD LISTING
# --------------------------------------------------

class FoodListingUpdate(BaseModel):
    title: str | None = Field(
        default=None,
        min_length=3,
        max_length=150,
    )

    description: str | None = Field(
        default=None,
        max_length=5000,
    )

    quantity: int | None = Field(
        default=None,
        gt=0,
    )

    quantity_unit: str | None = Field(
        default=None,
        min_length=1,
        max_length=30,
    )

    distribution_mode: DistributionMode | None = None

    pickup_address: str | None = Field(
        default=None,
        min_length=5,
        max_length=500,
    )

    latitude: float | None = Field(
        default=None,
        ge=-90,
        le=90,
    )

    longitude: float | None = Field(
        default=None,
        ge=-180,
        le=180,
    )

    available_from: datetime | None = None
    available_until: datetime | None = None
    expires_at: datetime | None = None

    storage_type: StorageType | None = None

    allergen_info: list[str] | None = Field(
        default=None,
        max_length=50,
    )

    is_vegetarian: bool | None = None

    @field_validator(
        "title",
        "quantity_unit",
        "pickup_address",
    )
    @classmethod
    def validate_optional_text(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:
            return value

        value = value.strip()

        if not value:
            raise ValueError("Field cannot be empty")

        return value

    @field_validator(
        "available_from",
        "available_until",
        "expires_at",
    )
    @classmethod
    def validate_optional_timezone(
        cls,
        value: datetime | None,
    ) -> datetime | None:

        if value is not None and (
            value.tzinfo is None or value.utcoffset() is None
        ):
            raise ValueError(
                "Datetime must include timezone information"
            )

        return value

    @field_validator("allergen_info")
    @classmethod
    def normalize_optional_allergens(
        cls,
        values: list[str] | None,
    ) -> list[str] | None:

        if values is None:
            return None

        return list(dict.fromkeys(
            value.strip().upper()
            for value in values
            if value.strip()
        ))

    @model_validator(mode="after")
    def validate_coordinates(self):

        if (
            (self.latitude is None)
            != (self.longitude is None)
        ):
            raise ValueError(
                "Latitude and longitude must be provided together"
            )

        return self


# --------------------------------------------------
# FOOD LISTING RESPONSE
# --------------------------------------------------

class FoodListingResponse(BaseModel):

    id: int
    donor_id: int

    title: str
    description: str | None

    category: FoodCategory

    quantity: int
    quantity_unit: str

    distribution_mode: DistributionMode
    status: FoodListingStatus

    pickup_address: str
    latitude: float
    longitude: float

    prepared_at: datetime
    available_from: datetime
    available_until: datetime
    expires_at: datetime

    storage_type: StorageType
    allergen_info: list[str]
    is_vegetarian: bool

    food_safety_verified: bool

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

