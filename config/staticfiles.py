import os

from django.contrib.staticfiles.finders import FileSystemFinder


class ExplorerFileSystemFinder(FileSystemFinder):
    def find_location(self, root, path, prefix=None):
        # Static URLs use forward slashes, but Django checks prefixes with os.sep.
        return super().find_location(root, path.replace("/", os.sep), prefix)
