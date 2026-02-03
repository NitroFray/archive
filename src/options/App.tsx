import {
  Autocomplete,
  Avatar,
  Box,
  Chip,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Popover,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Archive as ArchiveIcon,
  Delete as DeleteIcon,
  DeleteSweep as DeleteSweepIcon,
  Label as LabelIcon,
  OpenInNew as OpenInNewIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import {
  clearAllArchivedTabs,
  getAllLabels,
  getArchivedTabs,
  removeArchivedTab,
  updateTabLabels,
} from "../background/storage.ts";
import type { ArchivedTab } from "../background/types.ts";

dayjs.extend(relativeTime);

export function App() {
  const [tabs, setTabs] = useState<ArchivedTab[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [allLabels, setAllLabels] = useState<string[]>([]);
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [labelAnchorEl, setLabelAnchorEl] = useState<HTMLElement | null>(null);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingLabels, setEditingLabels] = useState<string[]>([]);

  useEffect(() => {
    loadTabs();

    // Listen for storage changes to update in real-time
    const listener = () => {
      loadTabs();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  async function loadTabs() {
    try {
      const archivedTabs = await getArchivedTabs();
      setTabs(archivedTabs);
      const labels = await getAllLabels();
      setAllLabels(labels);
    } catch (error) {
      console.error("Failed to load tabs:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (globalThis.confirm("Are you sure you want to delete this page?")) {
      await removeArchivedTab(id);
      setTabs((prev) => prev.filter((t) => t.id !== id));
    }
  }

  async function handleClearAll() {
    if (
      globalThis.confirm("Are you sure you want to clear all archived tabs?")
    ) {
      await clearAllArchivedTabs();
      setTabs([]);
      setAllLabels([]);
      setSelectedLabels([]);
    }
  }

  function handleOpen(url: string, switchToTab = false) {
    chrome.tabs.create({ url, active: switchToTab });
  }

  function handleOpenLabelEditor(
    event: React.MouseEvent<HTMLElement>,
    tab: ArchivedTab,
  ) {
    event.stopPropagation();
    setLabelAnchorEl(event.currentTarget);
    setEditingTabId(tab.id);
    setEditingLabels(tab.labels || []);
  }

  function handleCloseLabelEditor() {
    setLabelAnchorEl(null);
    setEditingTabId(null);
    setEditingLabels([]);
  }

  async function handleSaveLabels() {
    if (editingTabId) {
      await updateTabLabels(editingTabId, editingLabels);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === editingTabId ? { ...t, labels: editingLabels } : t
        )
      );
      const labels = await getAllLabels();
      setAllLabels(labels);
    }
    handleCloseLabelEditor();
  }

  function handleToggleLabelFilter(label: string) {
    setSelectedLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  }

  const filteredTabs = useMemo(() => {
    let result = tabs;

    // Filter by selected labels
    if (selectedLabels.length > 0) {
      result = result.filter((tab) =>
        selectedLabels.some((label) => tab.labels?.includes(label))
      );
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (tab) =>
          tab.title.toLowerCase().includes(query) ||
          tab.url.toLowerCase().includes(query) ||
          tab.labels?.some((label) => label.toLowerCase().includes(query)),
      );
    }

    return result;
  }, [tabs, searchQuery, selectedLabels]);

  // Group tabs by date
  const groupedTabs = useMemo(() => {
    const groups: Record<string, ArchivedTab[]> = {};

    filteredTabs.forEach((tab) => {
      const date = dayjs(tab.archivedAt);
      const today = dayjs().startOf("day");
      const yesterday = today.subtract(1, "day");

      let dateKey: string;
      if (date.isAfter(today)) {
        dateKey = "Today";
      } else if (date.isAfter(yesterday)) {
        dateKey = "Yesterday";
      } else if (date.isAfter(today.subtract(7, "day"))) {
        dateKey = date.format("dddd");
      } else {
        dateKey = date.format("MMMM D, YYYY");
      }

      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(tab);
    });

    return groups;
  }, [filteredTabs]);

  const dateGroups = Object.keys(groupedTabs);

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box sx={{ mb: 4, display: "flex", alignItems: "center", gap: 2 }}>
        <Tooltip title="Shortcut: ⌘ + Shift + 2" arrow>
          <Box
            component="img"
            src="/icons/icon.svg"
            alt="Archive"
            sx={{ width: 40, height: 40, cursor: "help" }}
          />
        </Tooltip>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4" component="h1" fontWeight={500}>
            Archive
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Your saved tabs • {tabs.length}{" "}
            {tabs.length === 1 ? "item" : "items"}
          </Typography>
        </Box>
        {tabs.length > 0 && (
          <Tooltip title="Clear all">
            <IconButton onClick={handleClearAll} color="error">
              <DeleteSweepIcon />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      <TextField
        fullWidth
        placeholder="Search archived tabs..."
        value={searchQuery}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          setSearchQuery(e.target.value)}
        sx={{ mb: 2 }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon color="action" />
            </InputAdornment>
          ),
        }}
      />

      {allLabels.length > 0 && (
        <Box sx={{ mb: 3, display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ display: "flex", alignItems: "center", mr: 1 }}
          >
            <LabelIcon sx={{ fontSize: 18, mr: 0.5 }} />
            Filter:
          </Typography>
          {allLabels.map((label) => (
            <Chip
              key={label}
              label={label}
              size="small"
              onClick={() => handleToggleLabelFilter(label)}
              color={selectedLabels.includes(label) ? "primary" : "default"}
              variant={selectedLabels.includes(label) ? "filled" : "outlined"}
            />
          ))}
          {selectedLabels.length > 0 && (
            <Chip
              label="Clear filters"
              size="small"
              onClick={() => setSelectedLabels([])}
              onDelete={() =>
                setSelectedLabels([])}
              color="secondary"
              variant="outlined"
            />
          )}
        </Box>
      )}

      <Popover
        open={Boolean(labelAnchorEl)}
        anchorEl={labelAnchorEl}
        onClose={handleSaveLabels}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "left",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "left",
        }}
      >
        <Box sx={{ p: 2, width: 300 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            Edit Labels
          </Typography>
          <Autocomplete
            multiple
            freeSolo
            size="small"
            options={allLabels}
            value={editingLabels}
            onChange={(_, newValue) => setEditingLabels(newValue as string[])}
            renderTags={(value, getTagProps) =>
              value.map((option, index) => (
                <Chip
                  {...getTagProps({ index })}
                  key={option}
                  label={option}
                  size="small"
                />
              ))}
            renderInput={(params) => (
              <TextField
                {...params}
                placeholder="Add labels..."
                helperText="Press Enter to add a new label"
              />
            )}
          />
        </Box>
      </Popover>

      {loading
        ? (
          <Typography color="text.secondary" textAlign="center" py={8}>
            Loading...
          </Typography>
        )
        : tabs.length === 0
        ? (
          <Paper sx={{ p: 6, textAlign: "center" }}>
            <ArchiveIcon
              sx={{ fontSize: 64, color: "action.disabled", mb: 2 }}
            />
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No archived tabs yet
            </Typography>
            <Typography variant="body2" color="text.secondary" component="div">
              Press <Chip label="⌘ + Shift + 2" size="small" sx={{ mx: 0.5 }} />
              {" "}
              on any page to archive it
            </Typography>
          </Paper>
        )
        : filteredTabs.length === 0
        ? (
          <Typography color="text.secondary" textAlign="center" py={8}>
            No tabs match your search
          </Typography>
        )
        : (
          dateGroups.map((dateKey) => (
            <Box key={dateKey} sx={{ mb: 3 }}>
              <Typography
                variant="subtitle2"
                color="text.secondary"
                sx={{ mb: 1, px: 1, fontWeight: 600 }}
              >
                {dateKey}
              </Typography>
              <Paper variant="outlined">
                <List disablePadding>
                  {groupedTabs[dateKey].map((tab, index) => (
                    <Box key={tab.id}>
                      {index > 0 && <Divider component="li" />}
                      <ListItem
                        sx={{
                          "&:hover": {
                            bgcolor: "action.hover",
                          },
                          cursor: "pointer",
                        }}
                        onClick={() => handleOpen(tab.url, true)}
                        secondaryAction={
                          <Box sx={{ display: "flex", gap: 0.5 }}>
                            <Tooltip title="Edit labels">
                              <IconButton
                                edge="end"
                                size="small"
                                onClick={(e) =>
                                  handleOpenLabelEditor(e, tab)}
                              >
                                <LabelIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Open in new tab">
                              <IconButton
                                edge="end"
                                size="small"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpen(tab.url);
                                }}
                              >
                                <OpenInNewIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete">
                              <IconButton
                                edge="end"
                                size="small"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(tab.id);
                                }}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        }
                      >
                        <ListItemAvatar>
                          <Avatar
                            src={tab.favicon}
                            sx={{ width: 32, height: 32, bgcolor: "grey.200" }}
                            variant="rounded"
                          >
                            <ArchiveIcon sx={{ fontSize: 16 }} />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={
                            <Typography
                              variant="body2"
                              sx={{
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                pr: 8,
                              }}
                            >
                              {tab.title}
                            </Typography>
                          }
                          secondary={
                            <Box
                              component="span"
                              sx={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 0.5,
                              }}
                            >
                              <Box
                                component="span"
                                sx={{
                                  display: "flex",
                                  gap: 1,
                                  alignItems: "center",
                                }}
                              >
                                <Typography
                                  variant="caption"
                                  color="primary"
                                  sx={{
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    maxWidth: 400,
                                  }}
                                >
                                  {tab.url}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  color="text.disabled"
                                >
                                  •
                                </Typography>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ flexShrink: 0 }}
                                >
                                  {dayjs(tab.archivedAt).format("HH:mm")}
                                </Typography>
                              </Box>
                              {tab.labels && tab.labels.length > 0 && (
                                <Box
                                  component="span"
                                  sx={{
                                    display: "flex",
                                    gap: 0.5,
                                    flexWrap: "wrap",
                                  }}
                                >
                                  {tab.labels.map((label) => (
                                    <Chip
                                      key={label}
                                      label={label}
                                      size="small"
                                      sx={{
                                        height: 18,
                                        fontSize: "0.7rem",
                                        "& .MuiChip-label": {
                                          px: 1,
                                        },
                                      }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleLabelFilter(label);
                                      }}
                                    />
                                  ))}
                                </Box>
                              )}
                            </Box>
                          }
                        />
                      </ListItem>
                    </Box>
                  ))}
                </List>
              </Paper>
            </Box>
          ))
        )}
    </Container>
  );
}
