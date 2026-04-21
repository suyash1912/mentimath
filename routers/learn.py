from fastapi import APIRouter

router = APIRouter(prefix="/api/learn")


@router.get("/tables")
def get_tables():
    data = {}
    for t in range(1, 31):
        data[t] = [{"mult": i, "result": t * i} for i in range(1, 21)]
    return data


@router.get("/squares")
def get_squares():
    return [{"n": i, "square": i * i} for i in range(1, 51)]


@router.get("/cubes")
def get_cubes():
    return [{"n": i, "cube": i ** 3} for i in range(1, 31)]


@router.get("/square_roots")
def get_square_roots():
    return [{"n": i * i, "root": i} for i in range(1, 31)]


@router.get("/cube_roots")
def get_cube_roots():
    return [{"n": i ** 3, "root": i} for i in range(1, 21)]
