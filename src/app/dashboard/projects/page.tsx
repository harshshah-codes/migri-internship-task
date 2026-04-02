"use client";

import { FolderKanban, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/components/shared/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

interface Project {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  taskCount: number;
  memberCount: number;
}

export default function ProjectsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    if (!user?.orgId) return;

    try {
      const response = await fetch(`/api/projects?orgId=${user.orgId}`);
      const data = await response.json();
      if (data.success) {
        setProjects(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch projects:", error);
    } finally {
      setIsLoading(false);
    }
  }, [user?.orgId]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleDelete = async (projectId: string) => {
    if (!user?.orgId || isDeleting) return;

    if (!confirm("Are you sure you want to delete this project?")) {
      return;
    }

    setIsDeleting(projectId);
    try {
      const response = await fetch(
        `/api/projects?projectId=${projectId}&orgId=${user.orgId}`,
        {
          method: "DELETE",
        },
      );
      const data = await response.json();
      if (data.success) {
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
      }
    } catch (error) {
      console.error("Failed to delete project:", error);
    } finally {
      setIsDeleting(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <Header
          title="Projects"
          subtitle="Manage your workspace projects"
          action={
            <Link href="/dashboard/projects/create">
              <Button disabled>
                <Plus className="mr-2 h-4 w-4" />
                Create Project
              </Button>
            </Link>
          }
        />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <p className="text-muted-foreground">Loading projects...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Header
        title="Projects"
        subtitle="Manage your workspace projects"
        action={
          <Link href="/dashboard/projects/create">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Project
            </Button>
          </Link>
        }
      />

      <div className="p-6 fade-in">
        {projects.length === 0 ? (
          <Card className="flex min-h-[400px] flex-col items-center justify-center">
            <CardContent className="text-center">
              <FolderKanban className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-semibold">No projects yet</h3>
              <p className="mb-6 text-sm text-muted-foreground">
                Create your first project to get started
              </p>
              <Link href="/dashboard/projects/create">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Project
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Card key={project.id} className="group">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-base">
                        {project.name}
                      </CardTitle>
                      <CardDescription className="mt-1 line-clamp-2">
                        {project.description || "No description"}
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {project.taskCount} tasks
                    </span>
                    <span className="text-muted-foreground">
                      {project.memberCount} members
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      Created {formatDate(project.created_at)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(project.id)}
                      disabled={isDeleting === project.id}
                    >
                      <Trash2 className="mr-1 h-3 w-3" />
                      {isDeleting === project.id ? "Deleting..." : "Delete"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
