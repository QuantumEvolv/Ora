
import React, { useState, useEffect, useMemo } from 'react';
import { Task } from './types';
import TaskCard from './components/TaskCard';
import AddTaskModal from './components/AddTaskModal';
import AboutPage from './components/AboutPage';
import { InfoIcon, PlusIcon } from './components/icons';

const postMessageToSw = (message: any) => {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage(message);
    }
};

const App: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const storedTasks = localStorage.getItem('tasks');
      return storedTasks ? JSON.parse(storedTasks) : [];
    } catch (error) {
      console.error("Error loading tasks from localStorage", error);
      return [];
    }
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [currentPage, setCurrentPage] = useState('home');
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);

  useEffect(() => {
    setIsMounted(true);
    try {
      localStorage.setItem('tasks', JSON.stringify(tasks));
    } catch (error) {
      console.error("Error saving tasks to localStorage", error);
    }
  }, [tasks]);

  useEffect(() => {
    // Initial notification check, but not requesting permission here anymore.
    // The request is now tied to the reminder toggle action.

    // Handle app opening from a notification click
    const urlParams = new URLSearchParams(window.location.search);
    const taskId = urlParams.get('taskId');
    if (taskId) {
        const alarmSound = document.getElementById('alarm-sound') as HTMLAudioElement;
        alarmSound?.play().catch(e => console.error("Error playing sound:", e));
        
        window.history.replaceState({}, document.title, "/");
    }
  }, []);

  const saveTask = (taskData: Omit<Task, 'id' | 'completed' | 'createdAt' | 'completedAt'>, id?: string) => {
    if (id) {
      // Update existing task
      let originalTask: Task | undefined;
      setTasks(prevTasks =>
        prevTasks.map(t => {
          if (t.id === id) {
            originalTask = t;
            return { ...t, ...taskData, deadline: new Date(taskData.deadline).toISOString() };
          }
          return t;
        })
      );
      
      const updatedTask = { ...taskData, id };
      if (originalTask?.reminder) {
        postMessageToSw({ type: 'CANCEL_REMINDER', payload: { id } });
      }
      if (updatedTask.reminder) {
        postMessageToSw({
          type: 'SCHEDULE_REMINDER',
          payload: { id: updatedTask.id, title: updatedTask.title, deadline: updatedTask.deadline }
        });
      }
    } else {
      // Create new task
      const newTask: Task = {
        ...taskData,
        id: Date.now().toString(),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setTasks(prevTasks => [newTask, ...prevTasks]);

      if (newTask.reminder) {
        postMessageToSw({
          type: 'SCHEDULE_REMINDER',
          payload: { id: newTask.id, title: newTask.title, deadline: newTask.deadline }
        });
      }
    }
  };

  const toggleTaskCompletion = (taskId: string) => {
    setTasks(prevTasks =>
      prevTasks.map(task => {
        if (task.id === taskId) {
          const isNowCompleted = !task.completed;
           if (isNowCompleted) {
             postMessageToSw({ type: 'CANCEL_REMINDER', payload: { id: taskId } });
           }
          return {
            ...task,
            completed: isNowCompleted,
            completedAt: isNowCompleted ? new Date().toISOString() : undefined,
          };
        }
        return task;
      })
    );
  };

  const deleteTask = (taskId: string) => {
    setTasks(prevTasks => prevTasks.filter(task => task.id !== taskId));
    postMessageToSw({ type: 'CANCEL_REMINDER', payload: { id: taskId } });
  };
  
  const handleStartEdit = (task: Task) => {
    setTaskToEdit(task);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    // Delay clearing taskToEdit to allow for exit animation
    setTimeout(() => setTaskToEdit(null), 400);
  };


  const { upcomingTasks, completedTasks } = useMemo(() => {
    const active = tasks.filter(task => !task.completed);
    const completed = tasks.filter(task => task.completed);
    
    active.sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
    
    completed.sort((a, b) => {
      if (a.completedAt && b.completedAt) {
        return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    
    return { upcomingTasks: active, completedTasks: completed };
  }, [tasks]);

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-[#F3EFE0] selection:bg-[#bda04a] selection:text-[#1a1a1a]" style={{padding: 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'}}>
      <div className="absolute inset-0 -z-10 h-full w-full bg-[#1a1a1a] bg-[radial-gradient(#3c3c3c_1px,transparent_1px)] [background-size:16px_16px]"></div>

      {currentPage === 'home' && (
        <>
            <div className="absolute bottom-6 left-6 z-10">
                <button
                    onClick={() => setCurrentPage('about')}
                    className="p-3 rounded-full bg-[#2a2a2a]/80 backdrop-blur-xl border border-stone-700 text-stone-400 hover:text-stone-100 hover:border-stone-500 transition-all duration-300 shadow-lg"
                    aria-label="About this app"
                >
                    <InfoIcon className="w-6 h-6" />
                </button>
            </div>
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20">
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="w-16 h-16 bg-[#bda04a] rounded-full flex items-center justify-center text-[#1a1a1a] shadow-lg shadow-[#bda04a]/30 transform hover:-translate-y-1 transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 ring-[#bda04a]/50 active:scale-95"
                    aria-label="Add a new task"
                >
                    <PlusIcon className="w-8 h-8" strokeWidth="2.5" />
                </button>
            </div>
        </>
      )}

      {currentPage === 'home' ? (
        <main className={`container mx-auto max-w-4xl p-4 md:p-8 pb-32 transition-opacity duration-500 ease-in ${isMounted ? 'opacity-100' : 'opacity-0'}`}>
          <header className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-stone-100 pb-2">
              Let’s get things done
            </h1>
          </header>

          <section>
            <h2 className="text-2xl font-semibold mb-6 text-stone-300">Upcoming</h2>
            <div className="grid gap-6">
              {upcomingTasks.length > 0 ? (
                  upcomingTasks.map(task => (
                      <TaskCard
                      key={task.id}
                      task={task}
                      onToggleComplete={toggleTaskCompletion}
                      onDelete={deleteTask}
                      onEdit={handleStartEdit}
                      />
                  ))
              ) : (
                  <div className="text-center py-10 px-6 bg-[#2a2a2a]/50 rounded-xl border border-stone-700">
                      <p className="text-stone-400">All clear! Add a new task to get started.</p>
                  </div>
              )}
            </div>
          </section>

          {completedTasks.length > 0 && (
            <section className="mt-12">
              <h2 className="text-2xl font-semibold mb-6 text-stone-300">Completed</h2>
              <div className="grid gap-6">
                {completedTasks.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleComplete={toggleTaskCompletion}
                    onDelete={deleteTask}
                    onEdit={handleStartEdit}
                  />
                ))}
              </div>
            </section>
          )}
        </main>
      ) : (
         <AboutPage onGoBack={() => setCurrentPage('home')} />
      )}


      <AddTaskModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSaveTask={saveTask}
        taskToEdit={taskToEdit}
      />
    </div>
  );
};

export default App;
