import { useCallback, useEffect, useState } from 'react';
import { loadProjects, saveProjects } from '../services/storage';

export function useProjects() {
  const [projects, setProjects] = useState(() => loadProjects());

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  const createProject = useCallback(({ name, description = '', instructions = '' }) => {
    const trimmed = (name || '').trim();
    if (!trimmed) return null;
    const project = {
      id: crypto.randomUUID(),
      name: trimmed,
      description: description.trim(),
      instructions: instructions.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [project, ...prev]);
    return project;
  }, []);

  const updateProject = useCallback((projectId, patch) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              ...patch,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
  }, []);

  const deleteProject = useCallback((projectId) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
  }, []);

  return {
    projects,
    createProject,
    updateProject,
    deleteProject,
  };
}
