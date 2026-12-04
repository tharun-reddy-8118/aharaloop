from fastapi import APIRouter,Depends,HTTPException,status

from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User,AccountStatus,UserRole
from app.schemas.auth import UserRegister,UserLogin,UserResponse,TokenResponse

from app.services.auth_service import register_user,login_user
from app.api.v1.dependencies import get_current_user
from app.models.user import User


router=APIRouter()

@router.post("/register",response_model=UserResponse,status_code=201)
def register(payload:UserRegister,db:Session=Depends(get_db)):
    return register_user(db,payload)


@router.post("/login",response_model=TokenResponse)
def login(payload:UserLogin,db:Session=Depends(get_db)):
    return login_user(db,payload)

@router.get("/me",response_model=UserResponse)
def get_profile(current_user:User=Depends(get_current_user)):
    return current_user