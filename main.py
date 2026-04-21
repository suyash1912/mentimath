from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from routers import quiz, learn

app = FastAPI(title="MentiMath")

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

app.include_router(quiz.router)
app.include_router(learn.router)


@app.get("/")
async def landing(request: Request):
    return templates.TemplateResponse(request, "landing.html")


@app.get("/playground")
async def playground(request: Request):
    return templates.TemplateResponse(request, "playground.html")


@app.get("/learn")
async def learn_page(request: Request):
    return templates.TemplateResponse(request, "learn.html")
