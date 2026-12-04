from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.user import User

def get_user_by_email(db:Session,email:str):
    statement=select(User).where(User.email==email)
    return db.execute(statement).scalar_one_or_none()


def get_user_by_phone(db:Session,phone:str):
    statement=select(User).where(User.phone==phone)
    return db.execute(statement).scalar_one_or_none() 


def get_user_by_email_or_phone(db:Session,identifier:str):
    statement=select(User).where(
        (User.email==identifier)| (User.phone==identifier)
    )
    return db.execute(statement).scalar_one_or_none()

def  get_user_by_id(db:Session,user_id:int):
    return db.get(User, user_id)


def create_user(db:Session,user:User)->User:
    db.add(user)
    db.commit()
    db.refresh(user)

    return user

def update_user(db: Session, user: User) -> User:
    db.commit()
    db.refresh(user)



def update_user_profile(db: Session, user: User) -> User:
    db.add(user)
    db.commit()
    db.refresh(user)

    return user


def deactivate_user(db: Session, user: User) -> User:
    db.add(user)
    db.commit()
    db.refresh(user)

    return user

