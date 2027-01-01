import { analyzePosition, reviewGameSync } from './chessEngine';

interface WorkerRequest {
  type: 'review' | 'eval';
  requestId: number;
  pgn?: string;
  fen?: string;
  depth?: number;
  options?: {
    id?: string;
    title?: string;
    timeClass?: string;
    source?: 'sample' | 'chesscom' | 'pgn';
    url?: string;
  };
}

let activeRequestId = 0;

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  activeRequestId = data.requestId;

  if (data.type === 'eval' && data.fen) {
    try {
      const result = analyzePosition(data.fen, data.depth ?? 3, 280);
      self.postMessage({ type: 'evalDone', requestId: data.requestId, result });
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId: data.requestId,
        error: err instanceof Error ? err.message : 'Engine evaluation failed.',
      });
    }
    return;
  }

  if (data.type === 'review' && data.pgn) {
    try {
      const report = reviewGameSync(data.pgn, {
        depth: data.depth ?? 2,
        ...data.options,
        shouldCancel: () => activeRequestId !== data.requestId,
        onProgress: (current, total, lastMoveSan) => {
          self.postMessage({
            type: 'progress',
            requestId: data.requestId,
            current,
            total,
            lastMoveSan,
          });
        },
      });
      if (report && activeRequestId === data.requestId) {
        self.postMessage({ type: 'reviewDone', requestId: data.requestId, report });
      }
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId: data.requestId,
        error: err instanceof Error ? err.message : 'Failed to parse or analyze PGN.',
      });
    }
  }
};
