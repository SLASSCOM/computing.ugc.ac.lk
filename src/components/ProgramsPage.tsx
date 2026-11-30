import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Filter, X, ChevronLeft, ExternalLink } from 'lucide-react';
import ProgramCard from './ProgramCard';
import ProgramModal from './ProgramModal';
import MultiSelectFilter from './MultiSelectFilter';
import LoadingSpinner from './LoadingSpinner';
import UniversityLogo from './UniversityLogo';
import { UniversityData, ProgramData, SlqfLevel } from '../types';

const TYPE_OPTIONS = [
  { value: 'UG', label: 'Undergraduate' },
  { value: 'PG', label: 'Postgraduate' },
];

const GROUP_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'university', label: 'University' },
  { value: 'type', label: 'Program Type' },
  { value: 'discipline', label: 'Discipline' },
  { value: 'course', label: 'Course of Study' },
  { value: 'slqf', label: 'SLQF Level' },
];

const formatSlqfLevel = (lvl: string, slqfLevels: SlqfLevel[]) => {
  const levelNum = parseFloat(lvl.split('/')[0]);
  const matchingLevel = slqfLevels.find((s) => s.level === levelNum);
  if (matchingLevel) {
    let qual = matchingLevel.qualification_awarded;
    if (qual.length > 30) {
      qual = qual.substring(0, 30) + '...';
    }
    return `SLQF ${lvl}: ${qual}`;
  }
  return `Level ${lvl}`;
};

interface StreamInfo {
  id: string;
  name: string;
}

const ProgramsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [universities, setUniversities] = useState<UniversityData[]>([]);
  const [programs, setPrograms] = useState<ProgramData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUniversities, setSelectedUniversities] = useState<string[]>(() => {
    const universityParam = searchParams.get('university');
    return universityParam ? [universityParam] : [];
  });
  const [selectedTypes, setSelectedTypes] = useState<string[]>(() => {
    const typeParam = searchParams.get('type');
    return typeParam ? [typeParam] : [];
  });
  const [selectedDisciplines, setSelectedDisciplines] = useState<string[]>([]);
  const [selectedCoursesOfStudy, setSelectedCoursesOfStudy] = useState<string[]>(() => {
    const courseParam = searchParams.get('course');
    return courseParam ? [courseParam] : [];
  });
  const [selectedStreams, setSelectedStreams] = useState<string[]>(() => {
    const streamParam = searchParams.get('stream');
    if (streamParam === 'et/bst') {
      return ['et', 'bst'];
    }
    return streamParam ? [streamParam] : [];
  });
  const [selectedSlqfLevels, setSelectedSlqfLevels] = useState<string[]>([]);
  const [coursesOfStudy, setCoursesOfStudy] = useState<{
    number: string;
    name: string;
    streams?: Record<string, boolean>;
  }[]>([]);
  const [streamsList, setStreamsList] = useState<StreamInfo[]>([]);
  const [slqfLevels, setSlqfLevels] = useState<SlqfLevel[]>([]);
  const [selectedProgram, setSelectedProgram] = useState<ProgramData | null>(null);
  const [groupBy, setGroupBy] = useState<string>('slqf');
  const skipUniversityUrlSync = useRef(false);
  const skipTypeUrlSync = useRef(false);
  const skipCourseUrlSync = useRef(false);
  const skipStreamUrlSync = useRef(false);

  const singleUniversityFromUrl =
    selectedUniversities.length === 1 ? selectedUniversities[0] : '';

  useEffect(() => {
    document.title = singleUniversityFromUrl
      ? `${singleUniversityFromUrl} | Computing Programs | UGC Sri Lanka`
      : 'Computing Programs | UGC Sri Lanka';
  }, [singleUniversityFromUrl]);

  useEffect(() => {
    if (skipUniversityUrlSync.current || skipTypeUrlSync.current || skipCourseUrlSync.current || skipStreamUrlSync.current) {
      skipUniversityUrlSync.current = false;
      skipTypeUrlSync.current = false;
      skipCourseUrlSync.current = false;
      skipStreamUrlSync.current = false;
      return;
    }
    const universityParam = searchParams.get('university') || '';
    setSelectedUniversities(universityParam ? [universityParam] : []);

    const typeParam = searchParams.get('type') || '';
    setSelectedTypes(typeParam ? [typeParam] : []);

    const courseParam = searchParams.get('course') || '';
    setSelectedCoursesOfStudy(courseParam ? [courseParam] : []);

    const streamParam = searchParams.get('stream') || '';
    if (streamParam === 'et/bst') {
      setSelectedStreams(['et', 'bst']);
    } else {
      setSelectedStreams(streamParam ? [streamParam] : []);
    }
  }, [searchParams]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [universitiesResponse, programsResponse, keysResponse] = await Promise.all([
          fetch(`${import.meta.env.BASE_URL}data/universities.json`),
          fetch(`${import.meta.env.BASE_URL}data/programs.json`),
          fetch(`${import.meta.env.BASE_URL}data/keys.json`),
        ]);

        const universitiesData: UniversityData[] = await universitiesResponse.json();
        const programsData: ProgramData[] = await programsResponse.json();
        const keysData = await keysResponse.json();

        const showOtherGovUniversities =
          import.meta.env.VITE_SHOW_OTHER_GOV_UNIVERSITIES !== 'false';
        const visibleUniversities = showOtherGovUniversities
          ? universitiesData
          : universitiesData.filter(
              (u) => u.established_under === 'University Grants Commission'
            );
        const visibleUniversityNames = new Set(
          visibleUniversities.map((u) => u.university_hei)
        );
        const visiblePrograms = showOtherGovUniversities
          ? programsData
          : programsData.filter((p) => visibleUniversityNames.has(p.university_hei));

        setUniversities(visibleUniversities);
        setPrograms(visiblePrograms);
        setCoursesOfStudy(keysData.courses_of_study || []);
        setStreamsList(keysData.streams || []);
        setSlqfLevels(keysData.slqf || []);
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const universityAssociationMap = useMemo(() => {
    const map = new Map<string, string>();
    universities.forEach((uni) => {
      if (uni.associated_university) {
        map.set(uni.university_hei, uni.associated_university);
      }
    });
    return map;
  }, [universities]);

  const filteredPrograms = useMemo(() => {
    return programs.filter((program) => {
      const matchesSearch =
        !searchTerm ||
        Object.values(program).some(
          (value) =>
            value && value.toString().toLowerCase().includes(searchTerm.toLowerCase())
        );

      const matchesUniversity =
        selectedUniversities.length === 0 ||
        selectedUniversities.includes(program.university_hei) ||
        (program.university_hei &&
          selectedUniversities.includes(universityAssociationMap.get(program.university_hei) || ''));
      const matchesType =
        selectedTypes.length === 0 || selectedTypes.includes(program.ug_pg);
      const matchesDiscipline =
        selectedDisciplines.length === 0 ||
        (program.discipline !== null && selectedDisciplines.includes(program.discipline));
      const matchesCourseOfStudy =
        selectedCoursesOfStudy.length === 0 ||
        (program.code_of_study && selectedCoursesOfStudy.includes(program.code_of_study.substring(0, 3))) ||
        (!program.code_of_study && selectedCoursesOfStudy.includes('Other'));
      const matchesStreams =
        selectedStreams.length === 0 ||
        (program.code_of_study && (() => {
          const courseCode = program.code_of_study.substring(0, 3);
          const course = coursesOfStudy.find(c => c.number === courseCode);
          if (!course || !course.streams) return false;
          return selectedStreams.some(streamId => course.streams?.[streamId] === true);
        })());
      const matchesSlqfLevel =
        selectedSlqfLevels.length === 0 ||
        (program.slqf !== null && selectedSlqfLevels.includes(program.slqf)) ||
        (program.slqf === null && selectedSlqfLevels.includes('N/A'));

      return (
        matchesSearch &&
        matchesUniversity &&
        matchesType &&
        matchesDiscipline &&
        matchesCourseOfStudy &&
        matchesStreams &&
        matchesSlqfLevel
      );
    });
  }, [
    programs,
    searchTerm,
    selectedUniversities,
    selectedTypes,
    selectedDisciplines,
    selectedCoursesOfStudy,
    selectedStreams,
    selectedSlqfLevels,
    universityAssociationMap,
    coursesOfStudy,
  ]);

  const ugList = useMemo(
    () => filteredPrograms.filter((p) => p.ug_pg === 'UG'),
    [filteredPrograms]
  );
  const pgList = useMemo(
    () => filteredPrograms.filter((p) => p.ug_pg === 'PG'),
    [filteredPrograms]
  );

  const disciplines = useMemo(() => {
    return [...new Set(programs.map((p) => p.discipline).filter(Boolean))].sort();
  }, [programs]);

  const universityOptions = useMemo(
    () =>
      universities.map((uni) => ({
        value: uni.university_hei,
        label: uni.university_hei,
      })),
    [universities]
  );

  const disciplineOptions = useMemo(
    () =>
      disciplines.map((discipline) => ({
        value: discipline as string,
        label: discipline as string,
      })),
    [disciplines]
  );

  const courseOfStudyOptions = useMemo(() => {
    const activeNumbers = new Set(
      programs
        .map((p) => p.code_of_study?.substring(0, 3))
        .filter(Boolean)
    );
    const options = coursesOfStudy
      .filter((c) => activeNumbers.has(c.number))
      .map((c) => ({
        value: c.number,
        label: `${c.number} - ${c.name}`,
      }))
      .sort((a, b) => a.value.localeCompare(b.value));

    const hasProgramsWithoutCode = programs.some((p) => !p.code_of_study);
    if (hasProgramsWithoutCode) {
      options.push({ value: 'Other', label: 'Other' });
    }

    return options;
  }, [programs, coursesOfStudy]);

  const slqfOptions = useMemo(() => {
    const activeLevels = new Set(
      programs
        .map((p) => p.slqf)
        .filter((level): level is string => !!level)
    );
    const sortedLevels = Array.from(activeLevels).sort((a, b) => {
      const aNum = parseFloat(a.split('/')[0]);
      const bNum = parseFloat(b.split('/')[0]);
      return aNum - bNum;
    });

    const options = sortedLevels.map((lvl) => ({
      value: lvl,
      label: formatSlqfLevel(lvl, slqfLevels),
    }));

    const hasProgramsWithoutSlqf = programs.some((p) => !p.slqf);
    if (hasProgramsWithoutSlqf) {
      options.push({ value: 'N/A', label: 'Not Specified (N/A)' });
    }

    return options;
  }, [programs, slqfLevels]);

  const streamOptions = useMemo(() => {
    return streamsList.map((s) => ({
      value: s.id,
      label: s.name,
    }));
  }, [streamsList]);

  const courseOfStudyMap = useMemo(() => {
    const map = new Map<string, string>();
    coursesOfStudy.forEach((c) => {
      map.set(c.number, `${c.number} - ${c.name}`);
    });
    return map;
  }, [coursesOfStudy]);

  const groupedPrograms = useMemo(() => {
    if (groupBy === 'none') return null;

    const groups: { [key: string]: ProgramData[] } = {};

    filteredPrograms.forEach((program) => {
      let key = '';
      if (groupBy === 'university') {
        key = program.university_hei || 'Unknown';
      } else if (groupBy === 'type') {
        key = program.ug_pg === 'UG' ? 'Undergraduate' : 'Postgraduate';
      } else if (groupBy === 'discipline') {
        key = program.discipline || 'Not Specified';
      } else if (groupBy === 'course') {
        const code = program.code_of_study?.substring(0, 3) || 'Other';
        key = courseOfStudyMap.get(code) || 'Other';
      } else if (groupBy === 'slqf') {
        key = program.slqf ? formatSlqfLevel(program.slqf, slqfLevels) : 'Not Specified (N/A)';
      }

      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(program);
    });

    const sortedKeys = Object.keys(groups).sort((a, b) => {
      const aIsOther = a === 'Not Specified' || a === 'Other' || a === 'Not Specified (N/A)';
      const bIsOther = b === 'Not Specified' || b === 'Other' || b === 'Not Specified (N/A)';
      if (aIsOther && !bIsOther) return 1;
      if (!aIsOther && bIsOther) return -1;

      if (groupBy === 'slqf') {
        const aClean = a.replace('SLQF ', '').replace('Level ', '').split(':')[0];
        const bClean = b.replace('SLQF ', '').replace('Level ', '').split(':')[0];
        const aNum = parseFloat(aClean);
        const bNum = parseFloat(bClean);
        if (!isNaN(aNum) && !isNaN(bNum)) {
          return aNum - bNum;
        }
      }

      if (groupBy === 'type') {
        if (a === 'Undergraduate') return -1;
        if (b === 'Undergraduate') return 1;
      }

      return a.localeCompare(b);
    });

    return sortedKeys.map((key) => ({
      title: key,
      programs: groups[key],
    }));
  }, [filteredPrograms, groupBy, courseOfStudyMap, slqfLevels]);

  const selectedUniversityData = universities.find(
    (u) => u.university_hei === singleUniversityFromUrl
  );

  const updateUrlParams = (unis: string[], types: string[], courses: string[], streams: string[]) => {
    const params: Record<string, string> = {};
    if (unis.length === 1) {
      params.university = unis[0];
    }
    if (types.length === 1) {
      params.type = types[0];
    }
    if (courses.length === 1) {
      params.course = courses[0];
    }
    if (streams.length === 1) {
      params.stream = streams[0];
    }

    if (unis.length !== 1) {
      skipUniversityUrlSync.current = true;
    }
    if (types.length !== 1) {
      skipTypeUrlSync.current = true;
    }
    if (courses.length !== 1) {
      skipCourseUrlSync.current = true;
    }
    if (streams.length !== 1) {
      skipStreamUrlSync.current = true;
    }

    setSearchParams(params);
  };

  const handleUniversitiesChange = (values: string[]) => {
    setSelectedUniversities(values);
    updateUrlParams(values, selectedTypes, selectedCoursesOfStudy, selectedStreams);
  };

  const handleTypesChange = (values: string[]) => {
    setSelectedTypes(values);
    updateUrlParams(selectedUniversities, values, selectedCoursesOfStudy, selectedStreams);
  };

  const handleCoursesChange = (values: string[]) => {
    setSelectedCoursesOfStudy(values);
    updateUrlParams(selectedUniversities, selectedTypes, values, selectedStreams);
  };

  const handleStreamsChange = (values: string[]) => {
    setSelectedStreams(values);
    updateUrlParams(selectedUniversities, selectedTypes, selectedCoursesOfStudy, values);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedUniversities([]);
    setSelectedTypes([]);
    setSelectedDisciplines([]);
    setSelectedCoursesOfStudy([]);
    setSelectedStreams([]);
    setSelectedSlqfLevels([]);
    setSearchParams({});
  };

  const hasActiveFilters =
    searchTerm ||
    selectedUniversities.length > 0 ||
    selectedTypes.length > 0 ||
    selectedDisciplines.length > 0 ||
    selectedCoursesOfStudy.length > 0 ||
    selectedStreams.length > 0 ||
    selectedSlqfLevels.length > 0;

  const showUgSection = selectedTypes.length === 0 || selectedTypes.includes('UG');
  const showPgSection = selectedTypes.length === 0 || selectedTypes.includes('PG');

  const renderProgramSection = (
    id: string,
    title: string,
    list: ProgramData[],
    emptyMessage: string
  ) => (
    <section aria-labelledby={id} className="mb-12">
      <div className="mb-4 flex items-baseline justify-between border-b border-slate-200 pb-3">
        <h2 id={id} className="font-display text-2xl font-semibold text-ugc-navy">
          {title}
        </h2>
        <span className="text-sm text-slate-500">
          {list.length} {list.length === 1 ? 'program' : 'programs'}
        </span>
      </div>
      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          {emptyMessage}
        </p>
      ) : (
        <div className="space-y-4">
          {list.map((program, index) => (
            <ProgramCard
              key={`${id}-${index}`}
              program={program}
              university={universities.find(
                (u) => u.university_hei === program.university_hei
              )}
              onClick={() => setSelectedProgram(program)}
            />
          ))}
        </div>
      )}
    </section>
  );

  if (loading) {
    return <LoadingSpinner message="Loading programs..." />;
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-500">
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link to="/" className="hover:text-ugc-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ugc-gold rounded">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link
                to="/programs"
                className={`hover:text-ugc-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ugc-gold rounded ${!singleUniversityFromUrl ? 'font-medium text-ugc-navy' : ''
                  }`}
                onClick={() => {
                  setSelectedUniversities([]);
                  setSearchParams({});
                }}
              >
                Programs
              </Link>
            </li>
            {singleUniversityFromUrl && (
              <>
                <li aria-hidden="true">/</li>
                <li className="font-medium text-ugc-navy line-clamp-1">{singleUniversityFromUrl}</li>
              </>
            )}
          </ol>
        </nav>

        {singleUniversityFromUrl && (
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-ugc-navy hover:text-ugc-navyLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ugc-gold rounded"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back to Universities
          </Link>
        )}

        {/* Page Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            {selectedUniversityData ? (
              <div className="flex items-start gap-4">
                <UniversityLogo
                  universityHei={selectedUniversityData.university_hei}
                  image={selectedUniversityData.image}
                  className="h-16 w-16 shrink-0 rounded-full border border-slate-200 bg-white"
                  textClassName="text-xl font-bold text-ugc-navy"
                />
                <div>
                  <h1 className="font-display text-2xl font-bold text-ugc-navy sm:text-3xl">
                    {singleUniversityFromUrl}
                    {selectedUniversityData.abbreviation && ` (${selectedUniversityData.abbreviation})`}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                    <span>
                      {filteredPrograms.length} computing program
                      {filteredPrograms.length !== 1 ? 's' : ''} found
                    </span>
                    {selectedUniversityData.associated_university && (
                      <>
                        <span className="hidden text-slate-300 sm:inline">•</span>
                        <span>Associated with {selectedUniversityData.associated_university}</span>
                      </>
                    )}
                    {selectedUniversityData.established_under && (
                      <>
                        <span className="hidden text-slate-300 sm:inline">•</span>
                        <span>Established under {selectedUniversityData.established_under}</span>
                      </>
                    )}
                    {selectedUniversityData.url && (
                      <>
                        <span className="hidden text-slate-300 sm:inline">•</span>
                        <a
                          href={selectedUniversityData.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-ugc-navyLight hover:text-ugc-gold hover:underline transition-colors duration-150"
                        >
                          <span>Visit Website</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <h1 className="font-display text-3xl font-bold text-ugc-navy">
                  Computing Programs
                </h1>
                <p className="mt-1 text-slate-600">
                  Showing {filteredPrograms.length} of {programs.length} programs
                  {selectedUniversities.length > 1 &&
                    ` across ${selectedUniversities.length} universities`}
                </p>
              </>
            )}
          </div>
          <div className="shrink-0 flex items-center gap-2 bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-lg shadow-sm self-start md:self-end">
            <label htmlFor="groupBy" className="text-sm font-medium text-slate-600 whitespace-nowrap">
              Group by:
            </label>
            <select
              id="groupBy"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-sm font-semibold text-slate-700 shadow-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ugc-gold hover:border-slate-400 cursor-pointer transition-colors"
            >
              {GROUP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col md:flex-row gap-4 mb-6 md:items-end">
            <div className="w-full md:w-80 shrink-0">
              <MultiSelectFilter
                label="Filter by university"
                placeholder="All Universities"
                options={universityOptions}
                selected={selectedUniversities}
                onChange={handleUniversitiesChange}
                showLabel
              />
            </div>
            <div className="flex-grow w-full">
              <label
                htmlFor="programs-search"
                className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5"
              >
                Search
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="programs-search"
                  type="search"
                  placeholder="Search programs, universities, disciplines..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-4 text-sm focus:border-ugc-gold focus:outline-none focus:ring-1 focus:ring-ugc-gold"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <MultiSelectFilter
                label="Program Type"
                placeholder="All Types"
                options={TYPE_OPTIONS}
                selected={selectedTypes}
                onChange={handleTypesChange}
                showLabel
              />
            </div>

            <div>
              <MultiSelectFilter
                label="Discipline"
                placeholder="All Disciplines"
                options={disciplineOptions}
                selected={selectedDisciplines}
                onChange={setSelectedDisciplines}
                showLabel
              />
            </div>

            <div>
              <MultiSelectFilter
                label="Course of Study"
                placeholder="All UGC Courses"
                options={courseOfStudyOptions}
                selected={selectedCoursesOfStudy}
                onChange={handleCoursesChange}
                showLabel
              />
            </div>

            <div>
              <MultiSelectFilter
                label="Stream"
                placeholder="All Streams"
                options={streamOptions}
                selected={selectedStreams}
                onChange={handleStreamsChange}
                showLabel
              />
            </div>

            <div>
              <MultiSelectFilter
                label="SLQF Level"
                placeholder="All SLQF Levels"
                options={slqfOptions}
                selected={selectedSlqfLevels}
                onChange={setSelectedSlqfLevels}
                showLabel
              />
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={clearFilters}
                className="flex items-center gap-2 text-sm text-red-600 transition-colors hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ugc-gold rounded"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Clear All</span>
              </button>
            </div>
          )}
        </div>

        {/* Programs Sections */}
        {filteredPrograms.length === 0 ? (
          <div className="py-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
              <Search className="h-8 w-8 text-slate-400" aria-hidden="true" />
            </div>
            <h3 className="mb-2 text-lg font-semibold text-ugc-navy">No programs found</h3>
            <p className="text-slate-600">Try adjusting your search or filter criteria</p>
          </div>
        ) : groupBy !== 'none' && groupedPrograms ? (
          <div className="space-y-12">
            {groupedPrograms.map((group, groupIdx) => (
              <section key={groupIdx} aria-label={group.title}>
                <div className="flex items-center my-8 select-none">
                  <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-slate-300 to-slate-300"></div>
                  <h2 className="mx-4 flex-shrink-0 font-display text-lg sm:text-xl font-bold text-ugc-navy tracking-wide flex items-center gap-2">
                    <span>{group.title}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-sans text-xs font-semibold text-slate-500 border border-slate-200/60 shadow-sm">
                      {group.programs.length} {group.programs.length === 1 ? 'program' : 'programs'}
                    </span>
                  </h2>
                  <div className="h-[1px] flex-grow bg-gradient-to-l from-transparent via-slate-300 to-slate-300"></div>
                </div>
                <div className="space-y-4">
                  {group.programs.map((program, index) => (
                    <ProgramCard
                      key={`group-${groupIdx}-${index}`}
                      program={program}
                      university={universities.find(
                        (u) => u.university_hei === program.university_hei
                      )}
                      onClick={() => setSelectedProgram(program)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <>
            {showUgSection &&
              renderProgramSection(
                'ug-heading',
                'Undergraduate Programs',
                ugList,
                'No undergraduate programs match the current filters.'
              )}
            {showPgSection &&
              renderProgramSection(
                'pg-heading',
                'Postgraduate Programs',
                pgList,
                'No postgraduate programs match the current filters.'
              )}
          </>
        )}
      </div>

      {selectedProgram && (
        <ProgramModal
          program={selectedProgram}
          university={universities.find(
            (u) => u.university_hei === selectedProgram.university_hei
          )}
          coursesOfStudy={coursesOfStudy}
          slqfLevels={slqfLevels}
          onClose={() => setSelectedProgram(null)}
        />
      )}
    </div>
  );
};

export default ProgramsPage;
