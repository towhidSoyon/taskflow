<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Projects\IndexProjectsRequest;
use App\Http\Requests\Api\V1\Projects\StoreProjectRequest;
use App\Http\Requests\Api\V1\Projects\UpdateProjectRequest;
use App\Http\Resources\Api\V1\ProjectResource;
use App\Models\Project;
use App\Modules\Projects\Actions\CreateProject;
use App\Modules\Projects\Actions\DeleteProject;
use App\Modules\Projects\Actions\UpdateProject;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\Response;

class ProjectController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(Project::class, 'project');
    }

    public function index(IndexProjectsRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $projects = $request->user()
            ->projects()
            ->withCount('tasks')
            ->when(
                filled($filters['search'] ?? null),
                function (Builder $query) use ($filters): void {
                    $search = '%'.$filters['search'].'%';

                    $query->where(function (Builder $query) use ($search): void {
                        $query->where('name', 'like', $search)
                            ->orWhere('description', 'like', $search);
                    });
                },
            )
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return ProjectResource::collection($projects);
    }

    public function store(StoreProjectRequest $request, CreateProject $createProject): JsonResponse
    {
        $project = $createProject->execute($request->user(), $request->validated())
            ->loadCount('tasks');

        return ProjectResource::make($project)
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(Project $project): ProjectResource
    {
        return ProjectResource::make($project->loadCount('tasks'));
    }

    public function update(UpdateProjectRequest $request, Project $project, UpdateProject $updateProject): ProjectResource
    {
        return ProjectResource::make(
            $updateProject->execute($project, $request->validated())->loadCount('tasks'),
        );
    }

    public function destroy(Project $project, DeleteProject $deleteProject): JsonResponse
    {
        $deleteProject->execute($project);

        return response()->json([
            'data' => [
                'message' => 'Project deleted successfully.',
            ],
        ]);
    }
}
