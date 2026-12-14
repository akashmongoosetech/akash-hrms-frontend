import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { formatDate } from '../../Common/Commonfunction';
import { useToast } from '@/components/ui/toast';
import DataTable from '@/components/common/DataTable';
import type { DataTableColumn } from '@/components/common/DataTable';

interface Candidate {
  _id: string;
  name: string;
  email: string;
  phone: string;
  position: string;
  currentCompany: string;
  experience: string;
  expectedSalary: string;
  noticePeriod: string;
  coverLetter: string;
  resume: {
    contentType: string;
    filename: string;
  };
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface SyncSummary {
  status: string;
  summary: {
    totalFetched: number;
    new: number;
    updated: number;
    unchanged: number;
    deleted?: number;
  };
  error?: string;
  newCareers: Array<{ title: string }>;
  updatedCareers: Array<{ title: string }>;
}

export default function CandidateTable() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncSummary, setSyncSummary] = useState<SyncSummary | null>(null);
  const { notify } = useToast();

  useEffect(() => {
    fetchCandidates(currentPage);
  }, [currentPage]);

  const fetchCandidates = async (page: number) => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/candidates?page=${page}&limit=10`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setCandidates(data.candidates || []);
        setTotalPages(Math.ceil(data.total / 10));
      } else {
        setError('Failed to fetch candidates');
      }
    } catch (err) {
      setError('Error fetching candidates');
    } finally {
      setLoading(false);
    }
  };

  const updateCandidateStatus = async (id: string, status: string) => {
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/candidates/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status })
      });

      if (response.ok) {
        fetchCandidates(currentPage);
      } else {
        setError('Failed to update candidate status');
      }
    } catch (err) {
      setError('Error updating candidate status');
    }
  };

  const syncCareerData = async () => {
    setSyncLoading(true);
    setSyncSummary(null);
    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/candidates/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const result: SyncSummary = await response.json();
        setSyncSummary(result);

        if (result.status === 'Success') {
          if (result.summary.new === 0 && result.summary.updated === 0) {
            notify({
              title: 'Career Data Up to Date',
              description: 'Career data is already up to date. No new or updated requirements found.',
              variant: 'info',
            });
          } else {
            let description = `Synchronization completed!\n`;
            description += `• Total Fetched: ${result.summary.totalFetched}\n`;
            description += `• New Records: ${result.summary.new}\n`;
            description += `• Updated Records: ${result.summary.updated}\n`;
            description += `• Unchanged Records: ${result.summary.unchanged}\n\n`;

            if (result.newCareers.length > 0) {
              description += `New Careers:\n${result.newCareers.map((c, i) => `${i + 1}. ${c.title}`).join('\n')}\n\n`;
            }
            if (result.updatedCareers.length > 0) {
              description += `Updated Careers:\n${result.updatedCareers.map((c, i) => `${i + 1}. ${c.title}`).join('\n')}`;
            }

            notify({
              title: 'Career Data Synchronized Successfully',
              description,
              variant: 'success',
            });
          }
        } else {
          notify({
            title: 'Synchronization Failed',
            description: result.error || 'Unknown error occurred during synchronization',
            variant: 'destructive',
          });
        }

        fetchCandidates(currentPage);
      } else {
        const errorData = await response.json().catch(() => ({}));
        const detail = errorData.error || errorData.message || 'Failed to sync career data';
        const stageInfo = errorData.stage ? ` (stage: ${errorData.stage})` : '';
        notify({
          title: 'Synchronization Failed',
          description: `${detail}${stageInfo}`,
          variant: 'destructive',
        });
      }
    } catch (err) {
      notify({
        title: 'Synchronization Failed',
        description: 'Network error. Please check your connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setSyncLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return 'approved';
      case 'rejected':
        return 'rejected';
      default:
        return 'pending';
    }
  };

  const columns: DataTableColumn<Candidate>[] = [
    {
      key: '#',
      header: '#',
      accessor: '_id',
      sortable: false,
      searchable: false,
      width: 50,
      render: (_value, _row, index) => index + 1,
    },
    {
      key: 'name',
      header: 'Name',
      accessor: 'name',
      searchable: true,
    },
    {
      key: 'position',
      header: 'Position',
      accessor: 'position',
      searchable: true,
    },
    {
      key: 'expectedSalary',
      header: 'Expected Salary',
      accessor: 'expectedSalary',
      sortable: true,
      type: 'currency',
      currencySymbol: '₹',
    },
    {
      key: 'status',
      header: 'Status',
      accessor: 'status',
      searchable: true,
      type: 'status',
    },
    {
      key: 'createdAt',
      header: 'Applied Date',
      accessor: 'createdAt',
      sortable: true,
      type: 'date',
    },
    {
      key: 'actions',
      header: 'Actions',
      type: 'actions',
      sortable: false,
      searchable: false,
      width: 140,
      render: (_value, row) => (
        <div className="flex space-x-2">
          <button
            onClick={() => setSelectedCandidate(row)}
            className="text-gray-600 hover:text-gray-900"
            title="View Details"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7m-13.5-3a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
          </button>
          {row.status === 'pending' && (
            <>
              <button
                onClick={() => updateCandidateStatus(row._id, 'approved')}
                className="text-green-600 hover:text-green-900"
                title="Approve"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
              </button>
              <button
                onClick={() => updateCandidateStatus(row._id, 'rejected')}
                className="text-red-600 hover:text-red-900"
                title="Reject"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-6">
          <div className="h-6 w-32 animate-pulse rounded-md bg-gray-200" />
          <div className="h-10 w-48 animate-pulse rounded-md bg-gray-200" />
        </div>
        <div className="overflow-x-auto">
          <DataTable columns={columns} data={[]} loading skeletonRows={5} />
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-8 text-red-600">{error}</div>;
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Candidates</h3>
          {syncSummary && (
            <div className="mt-2 p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm">
              <div className="flex items-center space-x-2 mb-1">
                <svg className="h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                <span className="font-semibold text-blue-800">Last Sync Summary</span>
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <span className="text-blue-700">New: <span className="font-semibold">{syncSummary.summary.new}</span></span>
                <span className="text-emerald-700">Updated: <span className="font-semibold">{syncSummary.summary.updated}</span></span>
                <span className="text-slate-700">Unchanged: <span className="font-semibold">{syncSummary.summary.unchanged}</span></span>
              </div>
            </div>
          )}
        </div>
        <button
          onClick={syncCareerData}
          disabled={syncLoading}
          className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {syncLoading ? (
            <>
              <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              <span>Syncing...</span>
            </>
          ) : (
            <>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              <span>Sync Career Data</span>
            </>
          )}
        </button>
      </div>

      <DataTable
        columns={columns}
        data={candidates}
        loading={false}
        searchable
        searchPlaceholder="Search candidates..."
        sortable
        pagination
        pageSize={10}
        pageSizes={[5, 10, 25, 50, 100]}
        selectable={false}
        stickyHeader
        emptyTitle="No candidates found"
        emptyDescription="There are no candidates to display."
      />

      {candidates.length === 0 && (
        <div className="text-center py-8 text-gray-500">No candidates found</div>
      )}

      {/* Candidate Details Modal */}
      {selectedCandidate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <h3 className="text-lg font-semibold">Candidate Details</h3>
              <button onClick={() => setSelectedCandidate(null)} className="text-gray-500 hover:text-gray-700" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-gray-500 text-sm">Name</div>
                  <div className="text-gray-800 font-medium">{selectedCandidate.name}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Email</div>
                  <div className="text-gray-800">{selectedCandidate.email}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Phone</div>
                  <div className="text-gray-800">{selectedCandidate.phone}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Position</div>
                  <div className="text-gray-800">{selectedCandidate.position}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Current Company</div>
                  <div className="text-gray-800">{selectedCandidate.currentCompany || '-'}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Experience</div>
                  <div className="text-gray-800">{selectedCandidate.experience} years</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Expected Salary</div>
                  <div className="text-gray-800">₹{selectedCandidate.expectedSalary}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Notice Period</div>
                  <div className="text-gray-800">{selectedCandidate.noticePeriod}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Status</div>
                  <div className="text-gray-800 flex items-center space-x-2">
                    {getStatusIcon(selectedCandidate.status) === 'approved' ? (
                      <span className="h-5 w-5 text-green-500">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                      </span>
                    ) : getStatusIcon(selectedCandidate.status) === 'rejected' ? (
                      <span className="h-5 w-5 text-red-500">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                      </span>
                    ) : (
                      <span className="h-5 w-5 text-yellow-500">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                      </span>
                    )}
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${selectedCandidate.status === 'approved' ? 'bg-green-100 text-green-800' : selectedCandidate.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {selectedCandidate.status}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-gray-500 text-sm">Applied Date</div>
                  <div className="text-gray-800">{new Date(selectedCandidate.createdAt).toLocaleDateString()}</div>
                </div>
              </div>

              <div>
                <div className="text-gray-500 text-sm mb-2">Cover Letter</div>
                <div className="text-gray-800 bg-gray-50 p-3 rounded text-sm whitespace-pre-wrap">
                  {selectedCandidate.coverLetter}
                </div>
              </div>

              {selectedCandidate.resume && (
                <div>
                  <div className="text-gray-500 text-sm mb-2">Resume</div>
                  <div className="text-gray-800">
                    <a
                      href={`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/api/uploads/${selectedCandidate.resume.filename}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 underline"
                    >
                      {selectedCandidate.resume.filename}
                    </a>
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4 border-t">
                {selectedCandidate.status === 'pending' && (
                  <>
                    <button
                      onClick={() => {
                        updateCandidateStatus(selectedCandidate._id, 'approved');
                        setSelectedCandidate(null);
                      }}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => {
                        updateCandidateStatus(selectedCandidate._id, 'rejected');
                        setSelectedCandidate(null);
                      }}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
                    >
                      Reject
                    </button>
                  </>
                )}
                <button
                  onClick={() => setSelectedCandidate(null)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
