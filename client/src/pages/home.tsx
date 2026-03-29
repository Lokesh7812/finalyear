import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "../context/auth-context";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";
import { CodeEditor } from "@/components/code-editor";
import { FileExplorer } from "@/components/file-explorer";
import { MobileNav } from "@/components/mobile-nav";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Link, useLocation, useSearch } from "wouter";
import type { Generation, ProjectFile } from "@shared/schema";
import { formatCode } from "@/lib/formatter";
import {
  Sparkles,
  Download,
  History,
  Trash2,
  Plus,
  Code2,
  Loader2,
  ExternalLink,
  Clock,
  FileArchive,
  Monitor,
  Tablet,
  Smartphone,
  Menu,
  X,
  Eye,
  FileCode,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  FolderOpen,
  LogOut,
  ChevronDown,
  Users,
  Upload
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type DeviceMode = 'mobile' | 'tablet' | 'desktop';
type MobileView = 'prompt' | 'code' | 'preview';

export default function Home() {
  const { user, logout, getUsersByIds } = useAuth();
  const [, navigate] = useLocation();
  const [prompt, setPrompt] = useState("");
  const [currentHtml, setCurrentHtml] = useState<string | null>(null);
  const [currentGeneration, setCurrentGeneration] = useState<Generation | null>(null);

  // Multi-file state
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [activeFile, setActiveFile] = useState<ProjectFile | null>(null);
  const [isExplorerOpen, setIsExplorerOpen] = useState(true);

  const [progress, setProgress] = useState(0);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');

  // Mobile specific state
  const [createTeamName, setCreateTeamName] = useState("");
  const [createTeamPassword, setCreateTeamPassword] = useState("");
  const [joinTeamId, setJoinTeamId] = useState("");
  const [joinTeamPassword, setJoinTeamPassword] = useState("");
  const [isCreateTeamOpen, setIsCreateTeamOpen] = useState(false);
  const [isJoinTeamOpen, setIsJoinTeamOpen] = useState(false);
  const [isMyTeamOpen, setIsMyTeamOpen] = useState(false);
  const [myTeamMembers, setMyTeamMembers] = useState<any[]>([]);
  const [currentTeamId, setCurrentTeamId] = useState<string | null>(null);

  const stompClient = useRef<WebSocket | null>(null);
  const isRemoteUpdate = useRef(false);
  const [connected, setConnected] = useState(false);

  // Fetch the user's current team ID on mount
  useEffect(() => {
    const fetchTeamId = async () => {
      if (!user) return;
      try {
        const res = await fetch(`/api/teams/myid`, { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (!data) return;
        setCurrentTeamId(String(data));

        // Fetch team code
        try {
          const codeRes = await fetch(`/api/teams/code/${data}`, { credentials: "include" });
          if (codeRes.ok) {
            const codeData = await codeRes.json();
            const projectFiles: ProjectFile[] = [
              { name: "index.html", type: "html", content: codeData.htmlCode || "" },
              { name: "style.css", type: "css", content: codeData.cssCode || "" },
              { name: "script.js", type: "js", content: codeData.jsCode || "" },
            ];
            const formattedFiles = projectFiles.map((f) => ({ ...f, content: formatCode(f.content, f.type) }));
            setFiles(formattedFiles);
            const htmlFile = formattedFiles.find((f) => f.type === "html");
            if (htmlFile) {
              setCurrentHtml(htmlFile.content);
              setCurrentGeneration({ id: String(data), prompt: "Team Workspace", generatedHtml: htmlFile.content, files: JSON.stringify(formattedFiles), createdAt: new Date() } as Generation);
            }
            setActiveFile(htmlFile || formattedFiles[0] || null);
          }
        } catch (codeErr) {
          console.error("Error fetching team code:", codeErr);
        }
      } catch (err) {
        console.error("Error fetching team ID:", err);
      }
    };
    fetchTeamId();
  }, [user]);




  // Native WebSocket for real-time code sync
  useEffect(() => {
    if (!currentTeamId) {
      if (stompClient.current) {
        stompClient.current.close();
        stompClient.current = null;
        setConnected(false);
      }
      return;
    }

    const wsUrl = `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setConnected(true);
      // Join the team room
      ws.send(JSON.stringify({ type: "join", teamId: Number(currentTeamId) }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (String(data.teamId) !== String(currentTeamId)) return;
        isRemoteUpdate.current = true;
        setFiles((prev) => {
          const newFiles = [...prev];
          const idx = newFiles.findIndex((f) => f.type === data.fileType);
          if (idx !== -1) {
            if (newFiles[idx].content !== data.content) {
              newFiles[idx] = { ...newFiles[idx], content: data.content };
            }
          } else {
            const nameMap: Record<string, string> = { html: "index.html", css: "style.css", js: "script.js" };
            newFiles.push({ name: nameMap[data.fileType] || `unknown.${data.fileType}`, type: data.fileType as any, content: data.content });
          }
          return newFiles;
        });
        setActiveFile((prev) => {
          if (prev && prev.type === data.fileType && prev.content !== data.content) {
            return { ...prev, content: data.content };
          }
          return prev;
        });
        setTimeout(() => { isRemoteUpdate.current = false; }, 100);
      } catch (e) {
        console.error("WS message parse error:", e);
      }
    };

    ws.onclose = () => setConnected(false);

    stompClient.current = ws;

    return () => {
      ws.close();
      stompClient.current = null;
      setConnected(false);
    };
  }, [currentTeamId]);

  const sendUpdate = useCallback((fileType: string, content: string) => {
    if (!stompClient.current || !connected || !currentTeamId) return;
    if (stompClient.current.readyState !== WebSocket.OPEN) return;
    stompClient.current.send(JSON.stringify({
      type: "code",
      teamId: Number(currentTeamId),
      fileType,
      content,
    }));
  }, [connected, currentTeamId]);

  const handleCreateTeam = async () => {
    if (!user) return;
    try {
      const res = await fetch(`/api/teams/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ teamName: createTeamName, password: createTeamPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Team Created", description: data.message || `Team ${createTeamName} created successfully.` });
        setCurrentTeamId(String(data.teamId));

        // Save current code to the new team
        const htmlCode = files.find((f) => f.type === "html")?.content || "";
        const cssCode = files.find((f) => f.type === "css")?.content || "";
        const jsCode = files.find((f) => f.type === "js")?.content || "";
        await fetch(`/api/teams/code`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ teamId: data.teamId, htmlCode, cssCode, jsCode }),
        });

        setIsCreateTeamOpen(false);
        setCreateTeamName("");
        setCreateTeamPassword("");
      } else {
        throw new Error(data.error || "Failed to create team.");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleJoinTeam = async () => {
    if (!user) return;
    try {
      const res = await fetch(`/api/teams/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ teamName: joinTeamId, password: joinTeamPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Team Joined", description: data.message || "Joined team successfully." });
        setCurrentTeamId(String(data.teamId));
        setIsJoinTeamOpen(false);
        setJoinTeamId("");
        setJoinTeamPassword("");

        // Load team code
        const codeRes = await fetch(`/api/teams/code/${data.teamId}`, { credentials: "include" });
        if (codeRes.ok) {
          const codeData = await codeRes.json();
          const projectFiles: ProjectFile[] = [
            { name: "index.html", type: "html", content: codeData.htmlCode || "" },
            { name: "style.css", type: "css", content: codeData.cssCode || "" },
            { name: "script.js", type: "js", content: codeData.jsCode || "" },
          ];
          const formattedFiles = projectFiles.map((f) => ({ ...f, content: formatCode(f.content, f.type) }));
          setFiles(formattedFiles);
          const htmlFile = formattedFiles.find((f) => f.type === "html");
          if (htmlFile) {
            setCurrentHtml(htmlFile.content);
            setCurrentGeneration({ id: String(data.teamId), prompt: "Team Workspace", generatedHtml: htmlFile.content, files: JSON.stringify(formattedFiles), createdAt: new Date() } as Generation);
          }
          setActiveFile(htmlFile || formattedFiles[0] || null);
        }
      } else {
        throw new Error(data.error || "Failed to join team.");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleFetchTeam = async () => {
    if (!user || !getUsersByIds) return;
    try {
      const res = await fetch(`/api/teams/myteam`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        const members = data.members || [];
        if (members.length > 0) {
          const userIds = members.map((m: any) => m.userId).filter(Boolean);
          const userDetails = await getUsersByIds(userIds);
          const enrichedMembers = members.map((m: any) => {
            const detail = userDetails.find((u: any) => u.id === m.userId);
            return { ...m, name: detail ? detail.name : `User ${m.userId ? m.userId.slice(0, 8) : "Unknown"}` };
          });
          setMyTeamMembers(enrichedMembers);
          if (data.teamId) setCurrentTeamId(String(data.teamId));
        } else {
          setMyTeamMembers([]);
        }
        setIsMyTeamOpen(true);
      } else {
        const data = await res.json();
        throw new Error(data.error || "Failed to fetch team members.");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleLeaveTeam = async () => {
    if (!user) return;
    if (!window.confirm("Are you sure you want to leave the team?")) return;
    try {
      const res = await fetch(`/api/teams/leave`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to leave team.");
      toast({ title: "Left Team", description: data.message || "You have successfully left the team." });
      setCurrentTeamId(null);
      setMyTeamMembers([]);
      setIsMyTeamOpen(false);
      handleManualStart();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  // Mobile specific state - Sync with URL
  const [location, setLocation] = useLocation();
  const search = useSearch();

  const mobileView = useMemo(() => {
    const params = new URLSearchParams(search);
    const view = params.get("view") as MobileView;
    if (view && ['prompt', 'code', 'preview'].includes(view)) {
      return view;
    }
    return 'prompt';
  }, [search]);

  const setMobileView = useCallback((view: MobileView) => {
    const params = new URLSearchParams(window.location.search);
    if (view === 'prompt') {
      params.delete("view");
    } else {
      params.set("view", view);
    }
    const newSearch = params.toString();
    const newUrl = window.location.pathname + (newSearch ? `?${newSearch}` : "");
    setLocation(newUrl);
  }, [setLocation]);

  const [showHistory, setShowHistory] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [activeMobileFile, setActiveMobileFile] = useState<boolean>(false); // To close sheet on select

  // Persist state to session storage
  useEffect(() => {
    const saveState = () => {
      if (!prompt && !currentHtml) return;

      const state = {
        prompt,
        currentHtml,
        currentGeneration,
        files,
        activeFileName: activeFile?.name,
        timestamp: Date.now()
      };
      sessionStorage.setItem("teclanc_builder_state", JSON.stringify(state));
    };

    // Debounce save to avoid too many writes
    const timer = setTimeout(saveState, 1000);
    return () => clearTimeout(timer);
  }, [prompt, currentHtml, currentGeneration, files, activeFile]);

  // Restore state on load
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("teclanc_builder_state");
      if (saved) {
        const state = JSON.parse(saved);
        // Only restore if less than 24 hours old
        if (Date.now() - state.timestamp < 24 * 60 * 60 * 1000) {
          if (state.prompt) setPrompt(state.prompt);
          if (state.currentHtml) setCurrentHtml(state.currentHtml);
          if (state.currentGeneration) setCurrentGeneration(state.currentGeneration);
          if (state.files) {
            setFiles(state.files);
            if (state.activeFileName) {
              const file = state.files.find((f: ProjectFile) => f.name === state.activeFileName);
              if (file) setActiveFile(file);
            }
          }
        }
      }
    } catch (e) {
      console.error("Failed to restore state", e);
    }
  }, []);

  const { toast } = useToast();

  const { data: generations = [], isLoading: historyLoading } = useQuery<Generation[]>({
    queryKey: ["/api/generations"],
  });

  const generateMutation = useMutation({
    mutationFn: async (promptText: string) => {
      const response = await apiRequest("POST", "/api/generate", { prompt: promptText });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error || "Failed to generate website";
        const errorCode = errorData.code;
        const waitTime = errorData.waitTime;
        const error: any = new Error(errorMessage);
        error.code = errorCode;
        error.waitTime = waitTime;
        throw error;
      }
      return response.json();
    },
    onSuccess: (data: Generation) => {
      setCurrentHtml(data.generatedHtml);
      setCurrentGeneration(data);

      // Parse files or create from legacy fields
      let projectFiles: ProjectFile[] = [];
      try {
        if (data.files) {
          projectFiles = JSON.parse(data.files);
        }
      } catch (e) {
        // Fallback if parsing fails
      }

      // If no files (legacy support), create from individual fields
      if (projectFiles.length === 0) {
        // Extract body content for editability if needed, but for files we prefer full content
        // For legacy, we reconstruct
        const bodyMatch = data.generatedHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i);
        const bodyContent = bodyMatch ? bodyMatch[1].trim() : data.generatedHtml;

        projectFiles = [
          { name: 'index.html', type: 'html', content: bodyContent },
          { name: 'style.css', type: 'css', content: data.generatedCss || '' },
          { name: 'script.js', type: 'js', content: data.generatedJs || '' }
        ];
      }

      setFiles(projectFiles.map(f => ({
        ...f,
        content: formatCode(f.content, f.type)
      })));
      setActiveFile(prev => {
        const found = projectFiles.find(f => f.name === 'html/index.html' || f.name === 'index.html');
        return found ? { ...found, content: formatCode(found.content, found.type) } : projectFiles[0];
      });

      // On mobile, switch to preview automatically on success
      if (window.innerWidth < 768) {
        setMobileView('preview');
      }

      queryClient.invalidateQueries({ queryKey: ["/api/generations"] });
      toast({
        title: "Website generated!",
        description: "Your website is ready. Code has been formatted for readability.",
      });
    },
    onError: (error: any) => {
      let title = "Generation failed";
      let description = error.message || "Something went wrong. Please try again.";

      // Special handling for API key errors
      if (error.code === 'INVALID_API_KEY') {
        title = "🔑 API Key Required";
        description = "Please set up your Gemini API key. Check SETUP.md for instructions. Get your free key at: aistudio.google.com/app/apikey";
      } else if (error.code === 'RATE_LIMIT') {
        title = "⏱️ Rate Limit Reached";
        if (error.waitTime) {
          description = `Gemini free tier limit reached. Please wait ${error.waitTime} seconds before trying again.`;
        } else {
          description = error.message || "Please wait a moment before trying again. The free tier has usage limits.";
        }
      }

      toast({
        title,
        description,
        variant: "destructive",
        duration: error.waitTime ? (error.waitTime * 1000 + 2000) : 5000,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/generations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/generations"] });
      toast({
        title: "Deleted",
        description: "Generation removed from history.",
      });
    },
  });

  useEffect(() => {
    if (generateMutation.isPending) {
      setProgress(0);
      const interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 15;
        });
      }, 500);
      return () => clearInterval(interval);
    } else {
      setProgress(100);
    }
  }, [generateMutation.isPending]);

  const handleGenerate = useCallback(() => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (prompt.trim().length < 10) {
      toast({
        title: "Prompt too short",
        description: "Please describe your website in at least 10 characters.",
        variant: "destructive",
      });
      return;
    }
    generateMutation.mutate(prompt);
  }, [prompt, generateMutation, toast, user, navigate]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleGenerate();
      }
    },
    [handleGenerate]
  );

  const handleManualStart = useCallback(() => {
    const templateHtml = `<!-- Welcome to the Manual Code Editor! -->
<div class="container">
  <h1>Hello, World!</h1>
  <p>Start editing this code to see changes instantly.</p>
</div>`;

    const templateCss = `body {
  font-family: system-ui, sans-serif;
  line-height: 1.5;
  padding: 2rem;
  background: #f9fafb;
}

.container {
  max-width: 800px;
  margin: 0 auto;
  background: white;
  padding: 2rem;
  border-radius: 8px;
  box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
}

h1 {
  color: #111827;
  margin-top: 0;
}`;

    const templateJs = `// Add your JavaScript here
console.log('Hello from manual editor!');`;

    const manualFiles: ProjectFile[] = [
      { name: 'html/index.html', type: 'html', content: templateHtml },
      { name: 'css/style.css', type: 'css', content: templateCss },
      { name: 'js/script.js', type: 'js', content: templateJs }
    ];

    setPrompt(""); // Keep prompt empty for Home UI style
    setFiles(manualFiles.map(f => ({
      ...f,
      content: formatCode(f.content, f.type)
    })));
    setActiveFile(manualFiles[0]); // Don't format here, content already formatted above
    setCurrentHtml(templateHtml);

    // Auto switch to code view on mobile
    if (window.innerWidth < 768) {
      setMobileView('code');
    }

    // Set dummy generation object to enable view switching
    setCurrentGeneration({
      id: "manual-" + Date.now(),
      prompt: "Manual Coding Session",
      generatedHtml: templateHtml,
      generatedCss: templateCss,
      generatedJs: templateJs,
      files: JSON.stringify(manualFiles),
      createdAt: new Date()
    } as Generation);
  }, []);

  const handleDownloadZip = useCallback(() => {
    if (!currentGeneration) return;

    // Create a link to trigger download
    const link = document.createElement('a');
    link.href = `/api/download/${currentGeneration.id}`;
    link.download = `website-${currentGeneration.id}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Downloading...",
      description: "Your website is being downloaded as a ZIP file.",
    });
  }, [currentGeneration, toast]);

  const handleLoadGeneration = useCallback((generation: Generation) => {
    setPrompt(generation.prompt);
    setCurrentHtml(generation.generatedHtml);
    setCurrentGeneration(generation);

    // Parse files or create from legacy fields
    let projectFiles: ProjectFile[] = [];
    try {
      if (generation.files) {
        projectFiles = JSON.parse(generation.files);
      }
    } catch (e) {
      // Fallback
    }

    // Special handling for Manual Session to reset prompt view
    if (generation.id.startsWith('manual-')) {
      setPrompt("");
    }

    if (projectFiles.length === 0) {
      const bodyMatch = generation.generatedHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      const content = bodyMatch ? bodyMatch[1].trim() : generation.generatedHtml;

      projectFiles = [
        { name: 'index.html', type: 'html', content },
        { name: 'style.css', type: 'css', content: generation.generatedCss || '' },
        { name: 'script.js', type: 'js', content: generation.generatedJs || '' }
      ];
    }

    setFiles(projectFiles.map(f => ({
      ...f,
      content: formatCode(f.content, f.type)
    })));
    setActiveFile(prev => {
      const found = projectFiles.find(f => f.name === 'html/index.html' || f.name === 'index.html');
      return found ? { ...found, content: formatCode(found.content, found.type) } : projectFiles[0];
    });

    // On load, maybe stay on prompt or go to preview? Let's go to preview
    if (window.innerWidth < 768) {
      setMobileView('preview');
    }
  }, []);

  const handlePushToTeam = useCallback(async () => {
    if (!currentTeamId || !connected) {
      toast({
        title: "Not Connected",
        description: "You must be connected to a team to push code.",
        variant: "destructive"
      });
      return;
    }

    try {
      // 1. Broadcast all files via WebSocket for real-time updates
      console.log("Pushing all files to team (WebSocket):", currentTeamId);
      files.forEach(file => {
        sendUpdate(file.type, file.content);
      });

      // 2. Persist all three files to the Database
      const htmlFile = files.find(f => f.type === "html") || files.find(f => f.name.toLowerCase().endsWith(".html"));
      const cssFile = files.find(f => f.type === "css") || files.find(f => f.name.toLowerCase().endsWith(".css"));
      const jsFile = files.find(f => f.type === "js") || files.find(f => f.name.toLowerCase().endsWith(".js"));

      const payload = {
        teamId: Number(currentTeamId),
        htmlCode: htmlFile?.content || "",
        cssCode: cssFile?.content || "",
        jsCode: jsFile?.content || ""
      };

      console.log("Pushing Payload to DB (POST):", payload);

      const res = await fetch(`/api/teams/code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Server error ${res.status}`);
      }

      toast({
        title: "Code Pushed & Saved",
        description: "Successfully updated all files in the database and signaled team members.",
      });
    } catch (err: any) {
      console.error("Error pushing to DB:", err);
      toast({
        title: "Database Sync Error",
        description: "WebSocket update sent, but failed to save to database: " + err.message,
        variant: "destructive"
      });
    }
  }, [files, currentTeamId, connected, sendUpdate, toast]);

  const handleNewGeneration = useCallback(() => {
    setPrompt("");
    setCurrentHtml(null);
    setCurrentGeneration(null);
    setFiles([]);
    setActiveFile(null);
    setMobileView('prompt');
    setFiles([]);
    setActiveFile(null);
    setMobileView('prompt');
    sessionStorage.removeItem("teclanc_builder_state");
  }, [setMobileView]);

  // File Operations
  const handleFileUpdate = (newContent: string) => {
    if (!activeFile) return;

    setFiles(prev => prev.map(f =>
      f.name === activeFile.name ? { ...f, content: newContent } : f
    ));
    setActiveFile(prev => prev ? { ...prev, content: newContent } : null);

    // Broadcast if not a remote update
    if (!isRemoteUpdate.current && currentTeamId) {
      sendUpdate(activeFile.type, newContent);
    }
  };

  const handleFileAdd = (newFile: ProjectFile) => {
    setFiles(prev => [...prev, newFile]);
    setActiveFile(newFile);
  };

  const handleFileDelete = (fileName: string) => {
    setFiles(prev => prev.filter(f => f.name !== fileName));
    if (activeFile?.name === fileName) {
      setActiveFile(files.find(f => f.name !== fileName) || null);
    }
  };

  const handleFileSelect = (file: ProjectFile) => {
    setActiveFile(file);
    setActiveMobileFile(false); // Close sheet if open (mobile)
  }

  // Advanced Live Preview: Bundle all resources
  const livePreview = useMemo(() => {
    if (files.length === 0) return null;

    // Find the current HTML file to render
    // Prioritize html/index.html for the default view, or index.html, or any HTML file
    let htmlFile = activeFile?.type === 'html' ? activeFile : files.find(f => f.name === 'html/index.html' || f.name === 'index.html');

    if (!htmlFile) {
      // Fallback: Use the first HTML file found
      htmlFile = files.find(f => f.type === 'html');
    }

    if (!htmlFile) return null;

    // Collect all CSS content
    const cssContent = files
      .filter(f => f.type === 'css')
      .map(f => f.content)
      .join('\n');

    // Collect all JS content
    const jsContent = files
      .filter(f => f.type === 'js')
      .map(f => f.content)
      .join('\n');

    // Inject navigation script
    const navScript = `
      <script>
        document.addEventListener('click', (e) => {
          const link = e.target.closest('a');
          if (link && link.getAttribute('href')) {
            const href = link.getAttribute('href');
            // Allow anchor links to work natively
            if (href.startsWith('#')) return;
            
            e.preventDefault();
            // Send navigation request to parent
            window.parent.postMessage({ type: 'NAVIGATE', href }, '*');
          }
        });
      </script>
    `;

    const hasHtml = /<html[^>]*>/i.test(htmlFile.content);

    if (hasHtml) {
      let content = htmlFile.content;
      if (/<\/head>/i.test(content)) {
        content = content.replace(/<\/head>/i, `<style>\n${cssContent}\n</style>\n</head>`);
      } else {
        content = content.replace(/<html[^>]*>/i, `$&<head><style>\n${cssContent}\n</style></head>`);
      }

      const scriptInjection = `\n${navScript}\n<script>\n${jsContent}\n</script>\n`;
      if (/<\/body>/i.test(content)) {
        content = content.replace(/<\/body>/i, `${scriptInjection}</body>`);
      } else {
        content += scriptInjection;
      }
      return content;
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Live Preview - ${htmlFile.name}</title>
  <style>
${cssContent}
  </style>
</head>
<body>
${htmlFile.content}
${navScript}
  <script>
${jsContent}
  </script>
</body>
</html>`;
  }, [files, activeFile]);

  // Handle preview navigation messages
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'NAVIGATE' && e.data?.href) {
        const href = e.data.href;

        // Find file matching the href (simple resolution)
        // Adjust this logic for folder support if needed (relative paths)
        let targetName = href;

        // Remove leading ./ or /
        targetName = targetName.replace(/^(\.\/|\/)/, '');

        const targetFile = files.find(f => f.name === targetName);

        if (targetFile) {
          setActiveFile(targetFile);
          toast({
            title: "Navigating",
            description: `Switched to ${targetName}`,
          });
          // Also switch to code or preview view? 
          // If user clicked in preview, they are in preview. 
          // If we want to show the file code, switch to code view?
          // Actually, standard behavior is staying in preview unless they verify the code.
        } else {
          toast({
            title: "Link blocked",
            description: `File '${targetName}' not found in project.`,
            variant: "destructive"
          });
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [files, toast]);

  const truncatePrompt = (text: string, maxLength = 60) => {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  };

  // Device preview dimensions
  const getPreviewWidth = () => {
    switch (deviceMode) {
      case 'mobile': return '375px';
      case 'tablet': return '768px';
      case 'desktop': default: return '100%';
    }
  };

  const DeviceIcon = ({ mode }: { mode: DeviceMode }) => {
    switch (mode) {
      case 'mobile': return <Smartphone className="w-4 h-4" />;
      case 'tablet': return <Tablet className="w-4 h-4" />;
      case 'desktop': default: return <Monitor className="w-4 h-4" />;
    }
  };

  useEffect(() => {
    setShowHistory(false);
  }, []);

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* HEADER */}
      <header className="flex items-center justify-between gap-4 px-4 md:px-6 h-14 md:h-16 border-b shrink-0 z-40 bg-background">
        <div className="flex items-center gap-3">
          <img src="/logo.jpg" alt="Teclanc.AI Logo" className="w-8 h-8 md:w-9 md:h-9 rounded-lg object-cover" />
          <span className="text-lg md:text-xl font-semibold">Teclanc.AI</span>
        </div>

        {/* Desktop Header Controls */}
        <div className="hidden md:flex items-center gap-2">
          {currentHtml && (
            <>
              <div className="hidden lg:flex items-center gap-1 mr-2">
                {(['mobile', 'tablet', 'desktop'] as DeviceMode[]).map((mode) => (
                  <Button
                    key={mode}
                    variant={deviceMode === mode ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setDeviceMode(mode)}
                    className="gap-2"
                  >
                    <DeviceIcon mode={mode} />
                    <span className="hidden xl:inline capitalize">{mode}</span>
                  </Button>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={handleDownloadZip} className="hidden lg:flex">
                <FileArchive className="w-4 h-4 md:mr-2" />
                <span className="hidden xl:inline">ZIP</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handlePushToTeam} className="hidden lg:flex border-primary text-primary hover:bg-primary/10 hover:text-primary" title="Push code to team">
                <Upload className="w-4 h-4 md:mr-2" />
                <span className="hidden xl:inline">Push</span>
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" asChild className="gap-2">
            <Link href="/about">
              <User className="w-4 h-4" />
              <span className="hidden lg:inline">About</span>
            </Link>
          </Button>

          {user && (
            <>
              <Dialog open={isCreateTeamOpen} onOpenChange={setIsCreateTeamOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Users className="w-4 h-4" />
                    <span className="hidden lg:inline">Create Team</span>
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create a New Team</DialogTitle>
                    <DialogDescription>
                      Enter a name for your new team and start collaborating.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="teamName">Team Name</Label>
                      <Input
                        id="teamName"
                        value={createTeamName}
                        onChange={(e) => setCreateTeamName(e.target.value)}
                        placeholder="e.g. Dream Team"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="createTeamPassword">Password</Label>
                      <Input
                        id="createTeamPassword"
                        type="password"
                        value={createTeamPassword}
                        onChange={(e) => setCreateTeamPassword(e.target.value)}
                        placeholder="Enter password"
                      />
                    </div>
                  </div>
                  <Button onClick={handleCreateTeam} disabled={!createTeamName.trim() || !createTeamPassword.trim()}>
                    Create Team
                  </Button>
                </DialogContent>
              </Dialog>

              <Dialog open={isJoinTeamOpen} onOpenChange={setIsJoinTeamOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Users className="w-4 h-4" />
                    <span className="hidden lg:inline">Join Team</span>
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Join an Existing Team</DialogTitle>
                    <DialogDescription>
                      Enter the Team ID (or User ID) to join an existing team.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="teamId">Team ID / Name</Label>
                      <Input
                        id="teamId"
                        value={joinTeamId}
                        onChange={(e) => setJoinTeamId(e.target.value)}
                        placeholder="e.g. demo10"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="joinTeamPassword">Password</Label>
                      <Input
                        id="joinTeamPassword"
                        type="password"
                        value={joinTeamPassword}
                        onChange={(e) => setJoinTeamPassword(e.target.value)}
                        placeholder="Enter password"
                      />
                    </div>
                  </div>
                  <Button onClick={handleJoinTeam} disabled={!joinTeamId.trim() || !joinTeamPassword.trim()}>
                    Join Team
                  </Button>
                </DialogContent>
              </Dialog>

              <Dialog open={isMyTeamOpen} onOpenChange={setIsMyTeamOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2" onClick={(e) => { e.preventDefault(); handleFetchTeam(); }}>
                    <Users className="w-4 h-4" />
                    <span className="hidden lg:inline">My Team</span>
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Team Members</DialogTitle>
                    <DialogDescription>
                      {currentTeamId ? `Members of ${currentTeamId}` : "Your team members"}
                    </DialogDescription>
                  </DialogHeader>
                  <ScrollArea className="max-h-[300px] mt-4">
                    <div className="flex flex-col gap-2">
                      {myTeamMembers.length === 0 ? (
                        <p className="text-sm text-muted-foreground py-4 text-center">No members found.</p>
                      ) : (
                        myTeamMembers.map((member, idx) => (
                          <div key={idx} className="flex items-center gap-3 p-2 rounded-lg border bg-card text-card-foreground shadow-sm">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                              <User className="w-4 h-4 text-primary" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">{member.name || member.username || `User ${member.userId || member.id}`}</span>
                              {(member.email || member.role) && (
                                <span className="text-xs text-muted-foreground">{member.role || member.email}</span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                  <div className="mt-4 flex justify-end">
                    <Button variant="destructive" size="sm" onClick={handleLeaveTeam}>
                      <LogOut className="w-4 h-4 mr-2" />
                      Leave Team
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </>
          )}

          <Button variant="outline" size="sm" onClick={handleNewGeneration} className="gap-2">
            <Plus className="w-4 h-4" />
            <span className="hidden lg:inline">New</span>
          </Button>
          <ThemeToggle />

          {/* Auth buttons */}
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2 ml-1">
                  <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden lg:inline max-w-[100px] truncate">{user.name}</span>
                  <ChevronDown className="w-3 h-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium">{user.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email || user.mobile}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => { logout(); navigate("/login"); }}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Login</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/register">Sign Up</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile Header Controls */}
        <div className="md:hidden flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={() => setShowMobileMenu(!showMobileMenu)}>
            {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
          {/* If in code/preview mode, show relevant top actions? */}
          {currentHtml && mobileView === 'code' && (
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1">
                  <FolderOpen className="w-4 h-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-72">
                <SheetHeader className="p-4 border-b">
                  <SheetTitle>Files</SheetTitle>
                </SheetHeader>
                <FileExplorer
                  files={files}
                  activeFile={activeFile}
                  onFileSelect={handleFileSelect} // Closes sheet on select
                  onFileAdd={handleFileAdd}
                  onFileDelete={handleFileDelete}
                />
              </SheetContent>
            </Sheet>
          )}
          {currentHtml && mobileView === 'preview' && (
            <Button variant="outline" size="sm" onClick={handleDownloadZip}>
              <Download className="w-4 h-4" />
            </Button>
          )}
        </div>
      </header>

      {/* MOBILE MENU DRAWER */}
      {showMobileMenu && (
        <div className="md:hidden fixed inset-0 z-50 bg-background/80 backdrop-blur-sm" onClick={() => setShowMobileMenu(false)}>
          {/* ... existing mobile menu ... */}
          <div className="absolute right-0 top-0 h-full w-64 bg-background border-l shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between px-4 h-14 border-b">
                <span className="font-semibold">Menu</span>
                <Button variant="ghost" size="icon" onClick={() => setShowMobileMenu(false)}>
                  <X className="w-5 h-5" />
                </Button>
              </div>
              <nav className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
                {user ? (
                  <>
                    <div className="flex items-center gap-3 px-3 py-2">
                      <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{user.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{user.email || user.mobile}</p>
                      </div>
                    </div>
                    <div className="border-t my-2"></div>

                    <Button variant="ghost" className="w-full justify-start h-12 text-base" onClick={() => { setShowMobileMenu(false); setIsCreateTeamOpen(true); }}>
                      <Users className="w-5 h-5 mr-3" /> Create Team
                    </Button>
                    <Button variant="ghost" className="w-full justify-start h-12 text-base" onClick={() => { setShowMobileMenu(false); setIsJoinTeamOpen(true); }}>
                      <Users className="w-5 h-5 mr-3" /> Join Team
                    </Button>
                    <Button variant="ghost" className="w-full justify-start h-12 text-base" onClick={() => { setShowMobileMenu(false); handleFetchTeam(); }}>
                      <Users className="w-5 h-5 mr-3" /> My Team
                    </Button>
                    <div className="border-t my-2"></div>

                    <Button variant="ghost" className="w-full justify-start h-12 text-base" onClick={() => { logout(); navigate("/login"); setShowMobileMenu(false); }}>
                      <LogOut className="w-5 h-5 mr-3" /> Logout
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="ghost" className="w-full justify-start h-12 text-base" asChild onClick={() => setShowMobileMenu(false)}>
                      <Link href="/login">Login</Link>
                    </Button>
                    <Button variant="ghost" className="w-full justify-start h-12 text-base" asChild onClick={() => setShowMobileMenu(false)}>
                      <Link href="/register">Sign Up</Link>
                    </Button>
                  </>
                )}
                <div className="border-t my-2"></div>
                <Button variant="ghost" className="w-full justify-start h-12 text-base" asChild onClick={() => setShowMobileMenu(false)}>
                  <Link href="/about"><User className="w-5 h-5 mr-3" /> About</Link>
                </Button>
                <div className="border-t my-2"></div>
                <div className="px-3 py-2 flex justify-between items-center">
                  <span className="text-sm font-medium">Theme</span>
                  <ThemeToggle />
                </div>
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE PROMPT & VIEW SWITCHING */}
      {/* 
         LAYOUT STRATEGY:
         - Desktop: Side-by-side (History, Code/Preview).
         - Mobile: One view active at a time determined by 'mobileView'.
      */}

      <main className="flex flex-1 overflow-hidden relative pb-16 md:pb-0">

        {/* DESKTOP SIDEBAR / MOBILE PROMPT VIEW */}
        {(!currentHtml || (window.innerWidth >= 768) || mobileView === 'prompt') && (
          <div className={`${(currentHtml && mobileView !== 'prompt') ? 'hidden md:flex' : 'flex'
            } flex-col w-full md:w-80 lg:w-96 border-r bg-muted/20 absolute md:static inset-0 z-10 bg-background md:bg-transparent`}>

            {/* Input Area */}
            <div className="flex flex-col flex-1 p-4 gap-4 md:border-b bg-background relative">
              {/* 
                 On mobile, we want this to be scrollable if history is long, 
                 but the input needs to be accessible. 
                 If we have history, show history list, and put input at bottom fixed?
                 
                 Let's keep it simple: History list takes space, Input fixed at bottom on mobile.
               */}

              {/* Mobile History List (If exists) */}
              {generations.length > 0 && (
                <div className="flex-1 overflow-y-auto mb-32 md:mb-0">
                  <div className="text-sm font-medium text-muted-foreground mb-2 px-1">History</div>
                  {generations.map((g) => (
                    <Card key={g.id} className="p-3 mb-2 cursor-pointer hover:shadow-md bg-card/50" onClick={() => handleLoadGeneration(g)}>
                      <div className="flex justify-between gap-2">
                        <div className="truncate text-sm font-medium">{truncatePrompt(g.prompt)}</div>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(g.id); }}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">{format(new Date(g.createdAt), "MMM d, h:mm a")}</div>
                    </Card>
                  ))}
                </div>
              )}

              {/* Prompt Input - Fixed bottom on mobile, normal on desktop */}
              <div className={`
                 flex flex-col gap-2 
                 ${window.innerWidth < 768 ? 'fixed bottom-16 left-0 right-0 p-4 bg-background border-t shadow-lg z-20' : ''}
               `}>
                <label className="text-sm font-medium text-muted-foreground hidden md:block">Describe your website</label>
                <Textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Create a modern portfolio website..."
                  className="min-h-[80px] md:min-h-32 font-mono text-sm resize-none"
                />
                {(!currentHtml || currentGeneration?.id?.startsWith('manual-')) && (
                  <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
                    {["Portfolio", "Blog", "Landing"].map(ex => (
                      <Button key={ex} variant="outline" size="sm" className="whitespace-nowrap" onClick={() => setPrompt(`Create a ${ex}...`)}>
                        {ex}
                      </Button>
                    ))}
                  </div>
                )}
                <Button size="lg" className="w-full" onClick={handleGenerate} disabled={generateMutation.isPending || prompt.trim().length < 10}>
                  {generateMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating...</> : <><Sparkles className="w-4 h-4 mr-2" /> Generate Website</>}
                </Button>

                {/* Manual Start Button for Mobile Prompt View */}
                {(!currentHtml || currentGeneration?.id?.startsWith('manual-')) && (
                  <Button variant="secondary" className="w-full mt-2" onClick={handleManualStart}>
                    <Code2 className="w-4 h-4 mr-2" /> Start Coding Manually
                  </Button>
                )}
              </div>
            </div>

            {/* Desktop History List */}
            <div className="hidden md:flex flex-1 overflow-hidden flex-col">
              <div className="flex items-center gap-2 px-4 py-3 border-b bg-background">
                <History className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">History</span>
              </div>
              <ScrollArea className="flex-1">
                <div className="flex flex-col p-3 gap-2">
                  {generations.map((g) => (
                    <Card key={g.id} className="p-3 cursor-pointer hover:shadow-md" onClick={() => handleLoadGeneration(g)}>
                      <div className="flex justify-between gap-2">
                        <div className="truncate text-sm font-medium">{truncatePrompt(g.prompt)}</div>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(g.id); }}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">{format(new Date(g.createdAt), "MMM d, h:mm a")}</div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </div>
        )}

        {/* WORKSPACE AREA */}
        <div className={`flex flex-col flex-1 overflow-hidden relative ${mobileView === 'prompt' && window.innerWidth < 768 && currentHtml ? 'hidden' : ''}`}>
          {generateMutation.isPending && (
            <div className="absolute top-0 left-0 right-0 z-50"><Progress value={progress} className="h-1 rounded-none" /></div>
          )}

          {generateMutation.isPending ? (
            <div className="flex flex-col items-center justify-center flex-1 gap-4">
              <Loader2 className="w-16 h-16 animate-spin text-primary" />
              <p className="text-lg font-medium">Generating your website...</p>
            </div>
          ) : currentHtml ? (
            <div className="flex flex-col lg:flex-row h-full">

              {/* FILE EXPLORER & EDITOR */}
              {/* On Mobile: Show this only if mobileView === 'code' */}
              <div className={`
                 flex flex-1 border-r overflow-hidden
                 ${window.innerWidth < 768 ? (mobileView === 'code' ? 'flex' : 'hidden') : 'flex'}
              `}>
                {/* Desktop Explorer */}
                <div className="hidden md:block h-full shrink-0">
                  {isExplorerOpen && (
                    <FileExplorer
                      files={files}
                      activeFile={activeFile}
                      onFileSelect={setActiveFile}
                      onFileAdd={handleFileAdd}
                      onFileDelete={handleFileDelete}
                    />
                  )}
                </div>

                <div className="flex flex-col flex-1 min-w-0">
                  <div className="hidden md:flex items-center gap-2 px-2 py-1 border-b bg-muted/20 h-10 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => setIsExplorerOpen(!isExplorerOpen)} className="h-8 w-8">
                      {isExplorerOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
                    </Button>
                    <span className="text-sm font-medium truncate">{activeFile?.name || 'No file selected'}</span>
                  </div>
                  <div className="flex-1 relative">
                    <CodeEditor
                      activeFile={activeFile}
                      onContentChange={handleFileUpdate}
                    />
                  </div>
                </div>
              </div>

              {/* PREVIEW PANEL */}
              {/* On Mobile: Show this only if mobileView === 'preview' */}
              <div className={`
                 flex flex-col w-full lg:w-1/2 bg-muted/5 border-l
                 ${window.innerWidth < 768 ? (mobileView === 'preview' ? 'flex h-full' : 'hidden') : 'flex'}
              `}>
                <div className="hidden md:flex items-center justify-between px-4 py-2 border-b bg-background h-10 shrink-0">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Preview</span>
                  </div>
                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => {
                    const blob = new Blob([livePreview || ''], { type: "text/html" });
                    window.open(URL.createObjectURL(blob), "_blank");
                  }}>
                    <ExternalLink className="w-3 h-3 mr-1" /> Open
                  </Button>
                </div>
                <div className="flex-1 bg-muted/10 md:p-4 flex items-center justify-center overflow-auto">
                  <div className="bg-white shadow-2xl transition-all duration-300 origin-top" style={{ width: getPreviewWidth(), height: '100%' }}>
                    <iframe
                      srcDoc={livePreview || ''}
                      className="w-full h-full border-0"
                      sandbox="allow-scripts"
                      title="Preview"
                    />
                  </div>
                </div>
              </div>

            </div>
          ) : (
            // LANDING STATE - Desktop Only (Mobile handles prompt view separately in sidebar area)
            <div className={`
                flex flex-col items-center justify-center flex-1 gap-4 p-8 text-center
                ${window.innerWidth < 768 ? 'hidden' : 'flex'}
             `}>
              <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
                <Code2 className="w-10 h-10 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-semibold">AI Website Builder</h2>
              <p className="text-muted-foreground max-w-md">Describe your dream website or start coding manually.</p>

              <div className="flex flex-wrap justify-center gap-2 mt-4">
                {["Portfolio", "Business Page", "Blog"].map(ex => (
                  <Button key={ex} variant="outline" size="sm" onClick={() => setPrompt(`Create a ${ex.toLowerCase()}...`)}>
                    {ex}
                  </Button>
                ))}
              </div>

              <div className="mt-8 pt-8 border-t w-full max-w-md">
                <Button variant="secondary" onClick={handleManualStart}>
                  <Code2 className="w-4 h-4 mr-2" /> Start Coding Manually
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* MOBILE NAVIGATION BAR */}
      <MobileNav
        currentView={mobileView}
        onViewChange={setMobileView}
        disabled={!currentHtml && !generateMutation.isPending && mobileView === 'prompt'}
      />
    </div>
  );
}
