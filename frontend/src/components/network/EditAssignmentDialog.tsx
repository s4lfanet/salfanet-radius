'use client';

import { useState, useEffect } from 'react';
import { X, Wifi } from 'lucide-react';
import { apiAdmin, ApiError } from '@/lib/api';
import OdpPortPicker from './OdpPortPicker';

interface ODP {
  id: string;
  name: string;
  distance: number;
  availablePorts: number[];
  assignedCount: number;
  portCount: number;
  ponPort: number;
  latitude: number;
  longitude: number;
  odc?: {
    name: string;
  };
  olt: {
    name: string;
  };
}

interface Assignment {
  id: string;
  customerId: string;
  odpId: string;
  portNumber: number;
  notes?: string;
  customer: {
    id: string;
    name: string;
    username: string;
    latitude?: number;
    longitude?: number;
  };
  odp: {
    id: string;
    name: string;
    portCount: number;
  };
}

interface EditAssignmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  assignment: Assignment | null;
}

export default function EditAssignmentDialog({
  isOpen,
  onClose,
  onSuccess,
  assignment,
}: EditAssignmentDialogProps) {
  const [nearestODPs, setNearestODPs] = useState<ODP[]>([]);
  const [selectedODP, setSelectedODP] = useState<ODP | null>(null);
  const [selectedPort, setSelectedPort] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingODPs, setLoadingODPs] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && assignment) {
      setNotes(assignment.notes || '');
      setSelectedPort(assignment.portNumber);
      fetchNearestODPs(assignment.customerId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, assignment]);

  const fetchNearestODPs = async (customerId: string) => {
    try {
      setLoadingODPs(true);
      const odps = await apiAdmin<ODP[]>(
        `/api/network/customers/assign?customerId=${customerId}`
      );
      setNearestODPs(odps);

      const currentOdp = odps.find((o: ODP) => o.id === assignment?.odpId);
      if (currentOdp) {
        setSelectedODP(currentOdp);
      }
    } catch (err) {
      console.error('Error fetching ODPs:', err);
      setError('Failed to load ODPs');
    } finally {
      setLoadingODPs(false);
    }
  };

  const handleUpdate = async () => {
    if (!assignment || !selectedODP || !selectedPort) {
      setError('Please select ODP and port');
      return;
    }

    try {
      setLoading(true);
      await apiAdmin('/api/network/customers/assign', {
        method: 'PUT',
        body: JSON.stringify({
          id: assignment.id,
          odpId: selectedODP.id,
          portNumber: selectedPort,
          notes,
        }),
      });

      onSuccess();
      handleClose();
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setNearestODPs([]);
    setSelectedODP(null);
    setSelectedPort(null);
    setNotes('');
    setError('');
    onClose();
  };

  if (!isOpen || !assignment) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-[20px] shadow-lg w-full max-w-2xl max-h-[90vh] flex flex-col border border-border">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              Edit Assignment
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {assignment.customer.name} ({assignment.customer.username})
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
           aria-label="Tutup">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <Wifi className="w-5 h-5 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">
                Select ODP ({nearestODPs.length > 0 ? nearestODPs.length : 0})
              </h3>
            </div>

            {loadingODPs ? (
              <div className="text-center py-12 text-gray-500">
                Loading nearest ODPs...
              </div>
            ) : nearestODPs.length === 0 ? (
              <div className="text-center py-12">
                <Wifi className="w-12 h-12 mx-auto text-gray-400 mb-2" />
                <p className="text-muted-foreground">
                  No ODPs available
                </p>
              </div>
            ) : (
              <OdpPortPicker
                odps={nearestODPs}
                selectedOdpId={selectedODP?.id ?? null}
                selectedPort={selectedPort}
                onSelectOdp={(o) => {
                  setSelectedODP(nearestODPs.find((x) => x.id === o.id) ?? null);
                  setSelectedPort(o.id === assignment.odpId ? assignment.portNumber : null);
                }}
                onSelectPort={setSelectedPort}
                currentOdpId={assignment.odpId}
                currentPort={assignment.portNumber}
              />
            )}

            {/* Notes */}
            {selectedODP && selectedPort && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Notes (Optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any notes about this assignment..."
                  rows={3}
                  className="w-full px-4 py-2 bg-card border border-border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-border bg-muted">
          <button
            onClick={handleClose}
            className="px-6 py-2 text-muted-foreground hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleUpdate}
            disabled={!selectedODP || !selectedPort || loading}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors disabled:cursor-not-allowed flex items-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Updating...
              </>
            ) : (
              'Update Assignment'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
