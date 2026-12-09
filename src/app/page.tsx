'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Trophy, 
  RotateCcw, 
  User, 
  Bot, 
  Users, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  ArrowLeft, 
  Settings, 
  ShieldAlert,
  Zap
} from 'lucide-react';

type Player = 'X' | 'O';
type CellValue = Player | null;
type GameMode = 'pvp' | 'pve';
type AIDifficulty = 'easy' | 'hard';

const WINNING_COMBINATIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
  [0, 4, 8], [2, 4, 6]            // Diagonals
];

export default function TicTacToeGame() {
  // Game Configuration States
  const [gameMode, setGameMode] = useState<GameMode>('pve');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('hard');
  const [playerSymbol, setPlayerSymbol] = useState<Player>('X');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [setupComplete, setSetupComplete] = useState<boolean>(false);

  // Core Game States
  const [board, setBoard] = useState<CellValue[]>(Array(9).fill(null));
  const [xIsNext, setXIsNext] = useState<boolean>(true);
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [winner, setWinner] = useState<Player | 'draw' | null>(null);
  const [history, setHistory] = useState<{ board: CellValue[]; xIsNext: boolean }[]>([]);

  // Scores
  const [scores, setScores] = useState({
    X: 0,
    O: 0,
    draws: 0
  });

  // Sound effects generator using Web Audio API
  const playSound = useCallback((type: 'click' | 'win' | 'draw' | 'ai') => {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;

      if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.08);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'ai') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === 'win') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.2); // G5
        osc.frequency.setValueAtTime(1046.50, now + 0.3); // C6
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);
      } else if (type === 'draw') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.3);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch {
      // Audio context error fallback
    }
  }, [soundEnabled]);

  // Check Winner Helper
  const checkWinner = (currentBoard: CellValue[]) => {
    for (const combo of WINNING_COMBINATIONS) {
      const [a, b, c] = combo;
      if (currentBoard[a] && currentBoard[a] === currentBoard[b] && currentBoard[a] === currentBoard[c]) {
        return { winner: currentBoard[a], line: combo };
      }
    }
    if (currentBoard.every(cell => cell !== null)) {
      return { winner: 'draw' as const, line: null };
    }
    return null;
  };

  // Minimax algorithm for Hard AI
  const minimax = (
    newBoard: CellValue[],
    depth: number,
    isMaximizing: boolean,
    aiSymbol: Player,
    humanSymbol: Player
  ): { score: number; index?: number } => {
    const res = checkWinner(newBoard);
    if (res) {
      if (res.winner === aiSymbol) return { score: 10 - depth };
      if (res.winner === humanSymbol) return { score: depth - 10 };
      return { score: 0 };
    }

    const availableCells = newBoard
      .map((val, idx) => (val === null ? idx : null))
      .filter((val): val is number => val !== null);

    if (isMaximizing) {
      let maxScore = -Infinity;
      let bestMove = availableCells[0];
      for (const idx of availableCells) {
        newBoard[idx] = aiSymbol;
        const result = minimax(newBoard, depth + 1, false, aiSymbol, humanSymbol);
        newBoard[idx] = null;
        if (result.score > maxScore) {
          maxScore = result.score;
          bestMove = idx;
        }
      }
      return { score: maxScore, index: bestMove };
    } else {
      let minScore = Infinity;
      let bestMove = availableCells[0];
      for (const idx of availableCells) {
        newBoard[idx] = humanSymbol;
        const result = minimax(newBoard, depth + 1, true, aiSymbol, humanSymbol);
        newBoard[idx] = null;
        if (result.score < minScore) {
          minScore = result.score;
          bestMove = idx;
        }
      }
      return { score: minScore, index: bestMove };
    }
  };

  // AI Move calculation
  const getAIMove = useCallback((currentBoard: CellValue[]) => {
    const aiSymbol: Player = playerSymbol === 'X' ? 'O' : 'X';
    const humanSymbol = playerSymbol;
    const availableCells = currentBoard
      .map((val, idx) => (val === null ? idx : null))
      .filter((val): val is number => val !== null);

    if (availableCells.length === 0) return null;

    if (difficulty === 'easy') {
      // Easy: Random valid move
      const randomIndex = Math.floor(Math.random() * availableCells.length);
      return availableCells[randomIndex];
    } else {
      // Hard: Minimax optimal move
      const best = minimax( [...currentBoard], 0, true, aiSymbol, humanSymbol );
      return best.index !== undefined ? best.index : availableCells[0];
    }
  }, [difficulty, playerSymbol]);

  // Handle Cell Click
  const handleCellClick = (index: number) => {
    if (board[index] !== null || winner !== null) return;

    // If PvE and it's AI turn, block
    const aiSymbol: Player = playerSymbol === 'X' ? 'O' : 'X';
    if (gameMode === 'pve' && ((xIsNext && playerSymbol !== 'X') || (!xIsNext && playerSymbol !== 'O'))) {
      return;
    }

    // Save history for undo
    setHistory(prev => [...prev, { board: [...board], xIsNext }]);

    const newBoard = [...board];
    const currentSymbol: Player = xIsNext ? 'X' : 'O';
    newBoard[index] = currentSymbol;
    setBoard(newBoard);
    playSound('click');

    const result = checkWinner(newBoard);
    if (result) {
      setWinner(result.winner);
      if (result.winner === 'draw') {
        playSound('draw');
        setScores(prev => ({ ...prev, draws: prev.draws + 1 }));
      } else {
        playSound('win');
        setWinningLine(result.line);
        setScores(prev => ({
          ...prev,
          [result.winner]: prev[result.winner] + 1
        }));
      }
    } else {
      setXIsNext(!xIsNext);
    }
  };

  // AI Turn effect
  useEffect(() => {
    if (!setupComplete || winner !== null || gameMode !== 'pve') return;

    const aiSymbol: Player = playerSymbol === 'X' ? 'O' : 'X';
    const isAiTurn = (xIsNext && playerSymbol === 'O') || (!xIsNext && playerSymbol === 'X');

    if (isAiTurn) {
      const timer = setTimeout(() => {
        const aiMove = getAIMove(board);
        if (aiMove !== null && board[aiMove] === null) {
          setHistory(prev => [...prev, { board: [...board], xIsNext }]);
          const newBoard = [...board];
          newBoard[aiMove] = aiSymbol;
          setBoard(newBoard);
          playSound('ai');

          const result = checkWinner(newBoard);
          if (result) {
            setWinner(result.winner);
            if (result.winner === 'draw') {
              playSound('draw');
              setScores(prev => ({ ...prev, draws: prev.draws + 1 }));
            } else {
              playSound('win');
              setWinningLine(result.line);
              setScores(prev => ({
                ...prev,
                [result.winner]: prev[result.winner] + 1
              }));
            }
          } else {
            setXIsNext(!xIsNext);
          }
        }
      }, 400);

      return () => clearTimeout(timer);
    }
  }, [board, xIsNext, gameMode, playerSymbol, setupComplete, winner, getAIMove, playSound]);

  // Reset Board / New Round
  const handleResetBoard = () => {
    setBoard(Array(9).fill(null));
    setWinner(null);
    setWinningLine(null);
    setHistory([]);
    // If PvE and AI is X, make AI move first
    if (gameMode === 'pve' && playerSymbol === 'O') {
      setXIsNext(true);
    } else {
      setXIsNext(true);
    }
  };

  // Undo Last Move
  const handleUndo = () => {
    if (history.length === 0 || winner !== null) return;
    
    // In PvE, undo two steps (player move + AI move) if possible, or 1 step depending on turn
    const stepsToUndo = gameMode === 'pve' ? 2 : 1;
    if (history.length < stepsToUndo) return;

    const targetState = history[history.length - stepsToUndo];
    setBoard(targetState.board);
    setXIsNext(targetState.xIsNext);
    setHistory(prev => prev.slice(0, prev.length - stepsToUndo));
    setWinner(null);
    setWinningLine(null);
    playSound('click');
  };

  // Full Reset / Back to Menu
  const handleBackToMenu = () => {
    setSetupComplete(false);
    handleResetBoard();
    setScores({ X: 0, O: 0, draws: 0 });
  };

  // Turn Indicator Text
  const getStatusMessage = () => {
    if (winner) {
      if (winner === 'draw') return 'It is a Epic Draw! 🤝';
      return `Player ${winner} Wins! 🎉`;
    }

    const currentTurnSymbol = xIsNext ? 'X' : 'O';
    if (gameMode === 'pve') {
      const isAiTurn = (xIsNext && playerSymbol === 'O') || (!xIsNext && playerSymbol === 'X');
      if (isAiTurn) {
        return `AI (${currentTurnSymbol}) is thinking... 🤖`;
      }
      return `Your Turn (${currentTurnSymbol}) ⚔️`;
    }

    return `Player ${currentTurnSymbol}&apos;s Turn 🎯`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-between p-4 sm:p-8 font-sans relative overflow-hidden selection:bg-cyan-500 selection:text-black">
      {/* Background Neon Glowing Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-fuchsia-500/10 rounded-full blur-3xl pointer-events-none animate-pulse" style={{ animationDelay: '1s' }} />

      {/* Top Header */}
      <header className="w-full max-w-xl flex items-center justify-between py-4 z-10 border-b border-slate-800/80 mb-6">
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30 text-white font-black text-xl">
            ✕
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 via-teal-300 to-fuchsia-400 bg-clip-text text-transparent">
              NEON TIC-TAC-TOE
            </h1>
            <p className="text-xs text-slate-400 font-medium">Cross &amp; Circle Arena</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition-all shadow-sm active:scale-95"
            title={soundEnabled ? 'Mute Sound' : 'Enable Sound'}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5 text-cyan-400" /> : <VolumeX className="w-5 h-5 text-slate-500" />}
          </button>

          {setupComplete && (
            <button
              onClick={handleBackToMenu}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-all shadow-sm active:scale-95"
            >
              <ArrowLeft className="w-4 h-4 text-cyan-400" />
              <span>Menu</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="w-full max-w-xl flex flex-col items-center flex-1 justify-center z-10 my-auto">
        {!setupComplete ? (
          // Setup / Mode Selection Screen
          <div className="w-full bg-slate-900/80 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-300">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-black text-white tracking-wide">Choose Game Mode</h2>
              <p className="text-sm text-slate-400">Select how you want to battle out your tactical matches.</p>
            </div>

            {/* Mode Select Buttons */}
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setGameMode('pve')}
                className={`flex flex-col items-center justify-center p-5 rounded-2xl border transition-all duration-300 gap-3 group ${
                  gameMode === 'pve'
                    ? 'bg-gradient-to-b from-cyan-500/20 to-blue-600/10 border-cyan-500 text-white shadow-lg shadow-cyan-500/20'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div className={`p-3 rounded-xl transition-all ${gameMode === 'pve' ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/50' : 'bg-slate-900 text-cyan-400'}`}>
                  <Bot className="w-6 h-6" />
                </div>
                <div className="text-center">
                  <div className="font-bold text-sm">Player vs AI</div>
                  <div className="text-xs text-slate-400 mt-0.5">Test your wits vs Bot</div>
                </div>
              </button>

              <button
                onClick={() => setGameMode('pvp')}
                className={`flex flex-col items-center justify-center p-5 rounded-2xl border transition-all duration-300 gap-3 group ${
                  gameMode === 'pvp'
                    ? 'bg-gradient-to-b from-fuchsia-500/20 to-pink-600/10 border-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/20'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div className={`p-3 rounded-xl transition-all ${gameMode === 'pvp' ? 'bg-fuchsia-500 text-slate-950 shadow-md shadow-fuchsia-500/50' : 'bg-slate-900 text-fuchsia-400'}`}>
                  <Users className="w-6 h-6" />
                </div>
                <div className="text-center">
                  <div className="font-bold text-sm">Local 2 Player</div>
                  <div className="text-xs text-slate-400 mt-0.5">Play with a friend</div>
                </div>
              </button>
            </div>

            {/* AI Settings if PvE */}
            {gameMode === 'pve' && (
              <div className="space-y-4 pt-2 border-t border-slate-800/80 animate-in fade-in duration-300">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                    AI Difficulty
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setDifficulty('easy')}
                      className={`py-2.5 px-4 rounded-xl border text-xs font-bold transition-all ${
                        difficulty === 'easy'
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-500/20'
                          : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      Easy (Casual)
                    </button>
                    <button
                      onClick={() => setDifficulty('hard')}
                      className={`py-2.5 px-4 rounded-xl border text-xs font-bold transition-all ${
                        difficulty === 'hard'
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300 shadow-md shadow-rose-500/20'
                          : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      Hard (Unbeatable AI)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                    Choose Your Symbol
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setPlayerSymbol('X')}
                      className={`py-3 rounded-xl border flex items-center justify-center gap-2 font-black text-lg transition-all ${
                        playerSymbol === 'X'
                          ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400 shadow-md shadow-cyan-500/20'
                          : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-cyan-400">✕</span> X (First)
                    </button>
                    <button
                      onClick={() => setPlayerSymbol('O')}
                      className={`py-3 rounded-xl border flex items-center justify-center gap-2 font-black text-lg transition-all ${
                        playerSymbol === 'O'
                          ? 'bg-fuchsia-500/20 border-fuchsia-500 text-fuchsia-400 shadow-md shadow-fuchsia-500/20'
                          : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-fuchsia-400">◯</span> O (Second)
                    </button>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setSetupComplete(true);
                handleResetBoard();
              }}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-teal-500 to-blue-600 text-slate-950 font-black text-base shadow-xl shadow-cyan-500/30 hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <Zap className="w-5 h-5 fill-slate-950" />
              <span>START BATTLE</span>
            </button>
          </div>
        ) : (
          // Active Gameplay Screen
          <div className="w-full flex flex-col items-center gap-6 animate-in fade-in duration-300">
            {/* Scoreboard Cards */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-md">
              <div className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${
                scores.X >= scores.O && scores.X > 0 ? 'bg-cyan-500/10 border-cyan-500/50 shadow-lg shadow-cyan-500/10' : 'bg-slate-900/60 border-slate-800'
              }`}>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span className="text-cyan-400">✕</span> {gameMode === 'pve' && playerSymbol === 'X' ? 'You (X)' : gameMode === 'pve' ? 'AI (X)' : 'Player X'}
                </span>
                <span className="text-2xl font-black text-cyan-400 mt-1">{scores.X}</span>
              </div>

              <div className="p-3 rounded-2xl border bg-slate-900/60 border-slate-800 flex flex-col items-center justify-center">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ties</span>
                <span className="text-2xl font-black text-slate-300 mt-1">{scores.draws}</span>
              </div>

              <div className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all ${
                scores.O >= scores.X && scores.O > 0 ? 'bg-fuchsia-500/10 border-fuchsia-500/50 shadow-lg shadow-fuchsia-500/10' : 'bg-slate-900/60 border-slate-800'
              }`}>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span className="text-fuchsia-400">◯</span> {gameMode === 'pve' && playerSymbol === 'O' ? 'You (O)' : gameMode === 'pve' ? 'AI (O)' : 'Player O'}
                </span>
                <span className="text-2xl font-black text-fuchsia-400 mt-1">{scores.O}</span>
              </div>
            </div>

            {/* Status Banner */}
            <div className={`w-full max-w-md py-3 px-5 rounded-2xl border flex items-center justify-center text-center font-bold text-sm transition-all shadow-md ${
              winner 
                ? winner === 'draw' 
                  ? 'bg-amber-500/10 border-amber-500/50 text-amber-300' 
                  : 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300 animate-bounce'
                : 'bg-slate-900/80 border-slate-800 text-slate-200'
            }`}>
              {getStatusMessage()}
            </div>

            {/* Game Board (3x3 Grid) */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-[360px] aspect-square p-3 bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-3xl shadow-2xl relative">
              {board.map((cell, index) => {
                const isWinningCell = winningLine?.includes(index);
                return (
                  <button
                    key={index}
                    onClick={() => handleCellClick(index)}
                    disabled={cell !== null || winner !== null}
                    className={`aspect-square rounded-2xl flex items-center justify-center text-5xl font-black transition-all duration-300 relative group overflow-hidden ${
                      isWinningCell
                        ? 'bg-emerald-500/20 border-2 border-emerald-400 shadow-lg shadow-emerald-500/40 scale-105'
                        : cell === null
                        ? 'bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/80 active:scale-95'
                        : 'bg-slate-900/90 border border-slate-800'
                    }`}
                  >
                    {/* Hover Glow effect for empty cells */}
                    {cell === null && winner === null && (
                      <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                    )}

                    {/* Cell Value with animation */}
                    {cell === 'X' && (
                      <span className="text-cyan-400 drop-shadow-[0_0_12px_rgba(34,211,238,0.6)] animate-in zoom-in duration-200">
                        ✕
                      </span>
                    )}
                    {cell === 'O' && (
                      <span className="text-fuchsia-400 drop-shadow-[0_0_12px_rgba(232,121,249,0.6)] animate-in zoom-in duration-200">
                        ◯
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 w-full max-w-md">
              <button
                onClick={handleUndo}
                disabled={history.length === 0 || winner !== null}
                className={`flex-1 py-3 px-4 rounded-2xl border font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                  history.length === 0 || winner !== null
                    ? 'bg-slate-900/30 border-slate-900 text-slate-600 cursor-not-allowed'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white shadow-md active:scale-95'
                }`}
              >
                <RotateCcw className="w-4 h-4 text-cyan-400" />
                <span>Undo Move</span>
              </button>

              <button
                onClick={handleResetBoard}
                className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 fill-slate-950" />
                <span>New Round</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="w-full max-w-xl text-center py-4 z-10 text-xs text-slate-500 border-t border-slate-900 mt-6">
        Neon Tic-Tac-Toe &bull; Built with Next.js &amp; Tailwind CSS
      </footer>
    </div>
  );
}
